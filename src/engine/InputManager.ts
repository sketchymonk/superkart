import { SCREEN_W, SCREEN_H } from '../constants';

// ---------------------------------------------------------------------------
// InputState — snapshot of all controls for one frame
// ---------------------------------------------------------------------------
export interface InputState {
  // Racing
  accelerate: boolean;
  brake:      boolean;
  left:       boolean;
  right:      boolean;
  turbo:      boolean;
  back:       boolean;

  // UI navigation (held)
  menuUp:    boolean;
  menuDown:  boolean;
  menuLeft:  boolean;
  menuRight: boolean;
  menuConfirm: boolean;
  menuBack:  boolean;

  // Just-pressed (true for exactly one frame)
  menuUpJP:      boolean;
  menuDownJP:    boolean;
  menuLeftJP:    boolean;
  menuRightJP:   boolean;
  menuConfirmJP: boolean;
  menuBackJP:    boolean;

  // Touch swipe helpers (internal, exposed for completeness)
  touchConfirm: boolean;
  touchConfirmJP: boolean;
}

// ---------------------------------------------------------------------------
// TouchButtonZone
// ---------------------------------------------------------------------------
interface TouchButtonZone {
  id: keyof InputState;
  x: number; y: number; w: number; h: number;
  label: string;
  activeTouches: Set<number>;
}

function blank(): InputState {
  return {
    accelerate: false, brake: false, left: false, right: false,
    turbo: false, back: false,
    menuUp: false, menuDown: false, menuLeft: false, menuRight: false,
    menuConfirm: false, menuBack: false,
    menuUpJP: false, menuDownJP: false, menuLeftJP: false, menuRightJP: false,
    menuConfirmJP: false, menuBackJP: false,
    touchConfirm: false, touchConfirmJP: false,
  };
}

// ---------------------------------------------------------------------------
// InputManager
// ---------------------------------------------------------------------------
export class InputManager {
  private keys: Set<string>     = new Set();
  private prevKeys: Set<string> = new Set();

  // Touch state keyed by id
  private touchZones: TouchButtonZone[] = [];
  private touchUIState = {
    swipeLeft: false, swipeRight: false,
    prevSwipeLeft: false, prevSwipeRight: false,
    tapConfirm: false, prevTapConfirm: false,
  };

  // Active touch tracking for swipe / tap on the UI area
  private uiTouches: Map<number, { startX: number; startY: number }> = new Map();

  public state: InputState = blank();

  // -------------------------------------------------------------------------
  // init — attach all listeners
  // -------------------------------------------------------------------------
  init(canvas: HTMLCanvasElement): void {
    this.buildRacingZones();
    this.setupKeyboardListeners();
    this.setupTouchListeners(canvas);
  }

  // -------------------------------------------------------------------------
  // update — called once per frame, computes state + just-pressed flags
  // -------------------------------------------------------------------------
  update(): void {
    const k = this.keys;
    const p = this.prevKeys;

    // --- Touch zone booleans ---
    const tz = (id: keyof InputState): boolean =>
      this.touchZones.some(z => z.id === id && z.activeTouches.size > 0);

    // --- Merge keyboard + touch into state ---
    const s = blank();

    // Racing
    s.accelerate = k.has('KeyA') || k.has('ArrowUp')   || k.has('KeyW') || tz('accelerate');
    s.brake      = k.has('KeyZ') || k.has('ArrowDown')  || k.has('KeyS') || tz('brake');
    s.left       = k.has('ArrowLeft')  || k.has('KeyQ') || tz('left');
    s.right      = k.has('ArrowRight') || k.has('KeyE') || tz('right');
    s.turbo      = k.has('Space') || k.has('ShiftLeft') || tz('turbo');
    s.back       = k.has('AltLeft') || k.has('KeyX');

    // Menu (held)
    s.menuUp      = k.has('ArrowUp')    || k.has('KeyW')  || this.touchUIState.swipeRight; // up = swipe up? — map to swipeLeft for left/right nav only
    s.menuDown    = k.has('ArrowDown')  || k.has('KeyS');
    s.menuLeft    = k.has('ArrowLeft')  || k.has('KeyA')  || this.touchUIState.swipeLeft;
    s.menuRight   = k.has('ArrowRight') || k.has('KeyD')  || this.touchUIState.swipeRight;
    s.menuConfirm = k.has('Enter') || k.has('Space') || k.has('KeyZ') || this.touchUIState.tapConfirm;
    s.menuBack    = k.has('Escape') || k.has('Backspace');

    // Just-pressed
    s.menuUpJP      = (k.has('ArrowUp')    || k.has('KeyW'))  && !(p.has('ArrowUp')    || p.has('KeyW'));
    s.menuDownJP    = (k.has('ArrowDown')  || k.has('KeyS'))  && !(p.has('ArrowDown')  || p.has('KeyS'));
    s.menuLeftJP    = (k.has('ArrowLeft')  || k.has('KeyA'))  && !(p.has('ArrowLeft')  || p.has('KeyA'));
    s.menuRightJP   = (k.has('ArrowRight') || k.has('KeyD'))  && !(p.has('ArrowRight') || p.has('KeyD'));
    s.menuConfirmJP = (k.has('Enter') || k.has('Space') || k.has('KeyZ'))
                    && !(p.has('Enter') || p.has('Space') || p.has('KeyZ'));
    s.menuBackJP    = (k.has('Escape') || k.has('Backspace'))
                    && !(p.has('Escape') || p.has('Backspace'));

    // Touch just-pressed for UI confirm
    s.touchConfirm   = this.touchUIState.tapConfirm;
    s.touchConfirmJP = this.touchUIState.tapConfirm && !this.touchUIState.prevTapConfirm;

    // Also add touch swipe just-pressed to menu nav JP
    s.menuLeftJP  = s.menuLeftJP  || (this.touchUIState.swipeLeft  && !this.touchUIState.prevSwipeLeft);
    s.menuRightJP = s.menuRightJP || (this.touchUIState.swipeRight && !this.touchUIState.prevSwipeRight);
    s.menuConfirmJP = s.menuConfirmJP || s.touchConfirmJP;

    this.state = s;

    // Save previous key state
    this.prevKeys = new Set(this.keys);

    // Advance touch UI prev state
    this.touchUIState.prevSwipeLeft  = this.touchUIState.swipeLeft;
    this.touchUIState.prevSwipeRight = this.touchUIState.swipeRight;
    this.touchUIState.prevTapConfirm = this.touchUIState.tapConfirm;
    // Reset one-frame flags
    this.touchUIState.swipeLeft  = false;
    this.touchUIState.swipeRight = false;
    this.touchUIState.tapConfirm = false;
  }

  // -------------------------------------------------------------------------
  // drawTouchControls
  // -------------------------------------------------------------------------
  drawTouchControls(ctx: CanvasRenderingContext2D, isRacing: boolean): void {
    if (!isRacing) return;

    ctx.save();
    for (const zone of this.touchZones) {
      const pressed = zone.activeTouches.size > 0;
      ctx.globalAlpha = pressed ? 0.7 : 0.4;
      ctx.fillStyle = '#ffffff';
      roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 8);
      ctx.fill();

      ctx.globalAlpha = pressed ? 0.9 : 0.6;
      ctx.strokeStyle = '#aaaaff';
      ctx.lineWidth = 2;
      roundRect(ctx, zone.x, zone.y, zone.w, zone.h, 8);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = pressed ? '#000033' : '#333366';
      ctx.font = `bold ${Math.floor(zone.h * 0.35)}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(zone.label, zone.x + zone.w / 2, zone.y + zone.h / 2);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // Private — keyboard
  // -------------------------------------------------------------------------
  private setupKeyboardListeners(): void {
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      this.keys.add(e.code);
      // Prevent browser scroll on arrow keys / space
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  // -------------------------------------------------------------------------
  // Private — touch
  // -------------------------------------------------------------------------
  private setupTouchListeners(canvas: HTMLCanvasElement): void {
    const toCanvas = (touch: Touch): { x: number; y: number } => {
      const rect = canvas.getBoundingClientRect();
      const scaleX = SCREEN_W / rect.width;
      const scaleY = SCREEN_H / rect.height;
      return {
        x: (touch.clientX - rect.left) * scaleX,
        y: (touch.clientY - rect.top)  * scaleY,
      };
    };

    const inZone = (z: TouchButtonZone, cx: number, cy: number): boolean =>
      cx >= z.x && cx <= z.x + z.w && cy >= z.y && cy <= z.y + z.h;

    // Swipe / tap detection threshold
    const SWIPE_THRESHOLD = 40; // pixels

    canvas.addEventListener('touchstart', (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const { x, y } = toCanvas(t);

        // Racing zones
        for (const zone of this.touchZones) {
          if (inZone(zone, x, y)) zone.activeTouches.add(t.identifier);
        }

        // UI nav zone = bottom 1/3 of screen
        if (y > SCREEN_H * 0.67) {
          this.uiTouches.set(t.identifier, { startX: x, startY: y });
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchmove', (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const { x, y } = toCanvas(t);
        const start = this.uiTouches.get(t.identifier);
        if (start) {
          const dx = x - start.startX;
          if (Math.abs(dx) > SWIPE_THRESHOLD) {
            if (dx < 0) this.touchUIState.swipeLeft  = true;
            else        this.touchUIState.swipeRight = true;
            // Reset start so we don't fire repeatedly
            this.uiTouches.set(t.identifier, { startX: x, startY: y });
          }
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchend', (e: TouchEvent) => {
      e.preventDefault();
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        const { x, y } = toCanvas(t);

        // Racing zones
        for (const zone of this.touchZones) {
          zone.activeTouches.delete(t.identifier);
        }

        // UI tap
        const start = this.uiTouches.get(t.identifier);
        if (start) {
          const dx = Math.abs(x - start.startX);
          const dy = Math.abs(y - start.startY);
          if (dx < 20 && dy < 20) {
            this.touchUIState.tapConfirm = true;
          }
          this.uiTouches.delete(t.identifier);
        }
      }
    }, { passive: false });

    canvas.addEventListener('touchcancel', (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        for (const zone of this.touchZones) zone.activeTouches.delete(t.identifier);
        this.uiTouches.delete(t.identifier);
      }
    });
  }

  // -------------------------------------------------------------------------
  // Private — build racing touch zones
  // -------------------------------------------------------------------------
  private buildRacingZones(): void {
    const z = (
      id: keyof InputState,
      xf: number, yf: number, wf: number, hf: number,
      label: string,
    ): TouchButtonZone => ({
      id, label,
      x: xf * SCREEN_W,
      y: yf * SCREEN_H,
      w: wf * SCREEN_W,
      h: hf * SCREEN_H,
      activeTouches: new Set(),
    });

    this.touchZones = [
      z('left',       0.01, 0.72, 0.13, 0.20, '<'),
      z('right',      0.15, 0.72, 0.13, 0.20, '>'),
      z('accelerate', 0.72, 0.72, 0.13, 0.17, 'A'),
      z('brake',      0.86, 0.72, 0.13, 0.17, 'B'),
      z('turbo',      0.72, 0.90, 0.27, 0.09, 'TURBO'),
    ];
  }
}

// ---------------------------------------------------------------------------
// Internal canvas helper (duplicated so UIRenderer isn't required here)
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
