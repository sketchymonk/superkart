/**
 * AudioManager — all sounds synthesised via the Web Audio API.
 * No audio files required.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private engineOscillator: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private muted: boolean = false;

  // -------------------------------------------------------------------------
  // Initialisation
  // -------------------------------------------------------------------------

  /**
   * Creates the AudioContext and starts the continuous engine drone.
   * Safe to call more than once — subsequent calls are no-ops.
   */
  init(): void {
    if (this.ctx) return;

    try {
      this.ctx = new AudioContext();
      this.setupEngine();
    } catch {
      // Browser may not support Web Audio; silently degrade
      this.ctx = null;
    }
  }

  // -------------------------------------------------------------------------
  // Continuous engine sound
  // -------------------------------------------------------------------------

  /** Call every frame with the kart's current speed and its maximum speed. */
  updateEngine(speed: number, maxSpeed: number, turboActive: boolean): void {
    if (!this.engineOscillator || !this.engineGain || this.muted) return;

    try {
      this.resume();

      const t = this.ctx!.currentTime;
      const ratio = maxSpeed > 0 ? Math.max(0, Math.min(1, speed / maxSpeed)) : 0;

      // 60–260 Hz sawtooth
      const freq = 60 + ratio * 200;
      this.engineOscillator.frequency.setTargetAtTime(freq, t, 0.05);

      // Slightly louder when using turbo
      const gain = this.muted ? 0 : turboActive ? 0.12 : 0.08;
      this.engineGain.gain.setTargetAtTime(gain, t, 0.05);
    } catch { /* ignore */ }
  }

  // -------------------------------------------------------------------------
  // One-shot sound effects
  // -------------------------------------------------------------------------

  /** Rising pitch sweep 200→800 Hz over 0.3 s, then a short sustain. */
  playTurbo(): void {
    this.oneShot(ctx => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(800, ctx.currentTime + 0.3);

      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.setTargetAtTime(0.08, ctx.currentTime + 0.3, 0.2);
      gain.gain.setTargetAtTime(0, ctx.currentTime + 1.0, 0.1);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 1.2);
    });
  }

  /** White noise burst with exponential decay — metallic bump. */
  playCollision(): void {
    this.oneShot(ctx => {
      const bufferSize = ctx.sampleRate * 0.3;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1);
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.4, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(ctx.currentTime);
    });
  }

  /** Three ascending notes: C4, E4, G4, each 0.1 s. */
  playCashPickup(): void {
    const notes = [261.63, 329.63, 392.0]; // C4, E4, G4
    this.playAscendingNotes(notes, 0.1, 0.18, 'sine');
  }

  /** Low beep (200 Hz) for counts 1, 2, 3. */
  playCountdown(number: 1 | 2 | 3): void {
    this.beep(200, 0.15, 'sine', 0.25);
  }

  /** High beep (800 Hz) for GO. */
  playGo(): void {
    this.beep(800, 0.3, 'sine', 0.3);
  }

  /** Short ascending arpeggio: C5, E5, G5, C6. */
  playLapComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5, E5, G5, C6
    this.playAscendingNotes(notes, 0.1, 0.15, 'triangle');
  }

  /** Five-note fanfare: G4, C5, E5, G5, C6. */
  playRaceFinish(): void {
    const notes = [392.0, 523.25, 659.25, 783.99, 1046.5]; // G4, C5, E5, G5, C6
    const durations = [0.15, 0.15, 0.15, 0.2, 0.4];

    this.oneShot(ctx => {
      let start = ctx.currentTime + 0.05;
      for (let i = 0; i < notes.length; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(notes[i], start);

        gain.gain.setValueAtTime(0.0, start);
        gain.gain.linearRampToValueAtTime(0.25, start + 0.02);
        gain.gain.setTargetAtTime(0, start + durations[i] * 0.7, durations[i] * 0.15);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + durations[i] + 0.05);

        start += durations[i];
      }
    });
  }

  // -------------------------------------------------------------------------
  // Mute toggle
  // -------------------------------------------------------------------------

  toggleMute(): void {
    this.muted = !this.muted;

    if (this.engineGain) {
      try {
        const t = this.ctx!.currentTime;
        this.engineGain.gain.setTargetAtTime(this.muted ? 0 : 0.08, t, 0.05);
      } catch { /* ignore */ }
    }
  }

  // -------------------------------------------------------------------------
  // Private helpers
  // -------------------------------------------------------------------------

  /** Resumes a suspended AudioContext (required after user gesture). */
  private resume(): void {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => { /* ignore */ });
    }
  }

  /** Create and start the looping engine oscillator. */
  private setupEngine(): void {
    if (!this.ctx) return;

    try {
      this.engineOscillator = this.ctx.createOscillator();
      this.engineGain = this.ctx.createGain();

      this.engineOscillator.type = 'sawtooth';
      this.engineOscillator.frequency.setValueAtTime(60, this.ctx.currentTime);

      this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);

      this.engineOscillator.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);

      this.engineOscillator.start();
    } catch {
      this.engineOscillator = null;
      this.engineGain = null;
    }
  }

  /**
   * Execute a callback that builds and plays a one-shot sound graph.
   * Handles mute check, context init, and resume automatically.
   */
  private oneShot(build: (ctx: AudioContext) => void): void {
    if (this.muted) return;

    if (!this.ctx) {
      // Lazy init on first user interaction
      try {
        this.ctx = new AudioContext();
        this.setupEngine();
      } catch {
        return;
      }
    }

    try {
      this.resume();
      build(this.ctx);
    } catch { /* ignore — audio failure should never crash the game */ }
  }

  /**
   * Play a sequence of notes at evenly-spaced intervals.
   * @param notes     Array of frequencies in Hz.
   * @param stepTime  Duration of each note (seconds).
   * @param fadeTime  How long each note's fade-out lasts (seconds).
   * @param type      Oscillator wave type.
   */
  private playAscendingNotes(
    notes: number[],
    stepTime: number,
    fadeTime: number,
    type: OscillatorType,
  ): void {
    this.oneShot(ctx => {
      let start = ctx.currentTime + 0.02;

      for (const freq of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0, start);
        gain.gain.linearRampToValueAtTime(0.25, start + 0.01);
        gain.gain.setTargetAtTime(0, start + stepTime * 0.6, fadeTime * 0.3);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(start);
        osc.stop(start + stepTime + fadeTime);

        start += stepTime;
      }
    });
  }

  /**
   * Play a single beep.
   * @param freq      Frequency in Hz.
   * @param duration  Duration in seconds.
   * @param type      Oscillator wave type.
   * @param volume    Peak gain (0-1).
   */
  private beep(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    this.oneShot(ctx => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);

      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + 0.01);
      gain.gain.setTargetAtTime(0, ctx.currentTime + duration * 0.7, duration * 0.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration + 0.05);
    });
  }
}
