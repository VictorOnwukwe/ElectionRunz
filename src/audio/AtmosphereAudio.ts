/**
 * Lightweight procedural Act 1 atmosphere audio using Web Audio API.
 * Synthesizes restrained, grounded auditory layers without external audio assets:
 * 1. Low crowd murmur (filtered band-passed noise with slow organic modulation)
 * 2. Distant road traffic (rumbling low-frequency noise with gentle swells)
 * 3. Subtle generator hum (faint 50Hz mains hum with soft 100/150Hz harmonics)
 * 4. Occasional footsteps (intermittent soft shoe-ground scuffs)
 * 5. Low official activity (subtle distant paper rustle / BVAS electronic beep / desk tap)
 *
 * Audio Safety:
 * - Respects browser user-gesture autoplay policies (waits for unlock / user interaction)
 * - Exposes master volume and mute controls
 * - Disposes audio nodes cleanly on scene reset / teardown
 */

export interface AtmosphereAudioOptions {
  readonly masterVolume?: number;
  readonly muted?: boolean;
}

export class AtmosphereAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private murmurGain: GainNode | null = null;
  private trafficGain: GainNode | null = null;
  private generatorGain: GainNode | null = null;

  private isUnlocked = false;
  private _muted = false;
  private _volume = 0.5;

  private footstepTimer = 0;
  private nextFootstepDelay = 6;
  private officialActivityTimer = 0;
  private nextOfficialActivityDelay = 14;

  // Track active procedural noise nodes to stop on disposal
  private activeSources: { stop: (when?: number) => void }[] = [];

  constructor(options?: AtmosphereAudioOptions) {
    this._volume = options?.masterVolume ?? 0.5;
    this._muted = options?.muted ?? false;
  }

  get isAudioUnlocked(): boolean {
    return this.isUnlocked && !!this.ctx && this.ctx.state === 'running';
  }

  get muted(): boolean {
    return this._muted;
  }

  setMuted(muted: boolean): void {
    this._muted = muted;
    this.updateMasterGain();
  }

  get masterVolume(): number {
    return this._volume;
  }

  setMasterVolume(vol: number): void {
    this._volume = Math.max(0, Math.min(1, vol));
    this.updateMasterGain();
  }

  /**
   * Called on user gesture (click, tap, keydown) or game start to initialize/resume Web Audio.
   * Safe to call repeatedly.
   */
  unlock(): void {
    try {
      if (typeof window === 'undefined') return;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.setupAudioGraph();
      }

      if (this.ctx.state === 'suspended') {
        const ctx = this.ctx;
        void ctx.resume().then(() => {
          if (this.ctx !== ctx) return;
          this.isUnlocked = true;
          this.updateMasterGain();
        }).catch(() => {});
      } else if (this.ctx.state === 'running') {
        this.isUnlocked = true;
        this.updateMasterGain();
      }
    } catch {
      // Audio is non-blocking atmospheric enhancement
    }
  }

  /**
   * Advances atmospheric timing for intermittent layers (footsteps, official desk/paper activity).
   */
  update(dt: number): void {
    if (!this.isAudioUnlocked || !this.ctx || this._muted) return;

    // 1. Intermittent occasional distant footsteps
    this.footstepTimer += dt;
    if (this.footstepTimer >= this.nextFootstepDelay) {
      this.footstepTimer = 0;
      this.nextFootstepDelay = 4 + Math.random() * 8; // every 4-12s
      this.playOccasionalFootstep();
    }

    // 2. Intermittent subtle official activity (faint paper rustle or BVAS prompt tone)
    this.officialActivityTimer += dt;
    if (this.officialActivityTimer >= this.nextOfficialActivityDelay) {
      this.officialActivityTimer = 0;
      this.nextOfficialActivityDelay = 10 + Math.random() * 15; // every 10-25s
      this.playOfficialActivity();
    }
  }

  /**
   * Creates the audio graph and continuous ambient loops:
   * crowd murmur, road traffic, and distant generator hum.
   */
  private setupAudioGraph(): void {
    if (!this.ctx) return;

    this.masterGain = this.ctx.createGain();
    this.updateMasterGain();
    this.masterGain.connect(this.ctx.destination);

    // 1. Crowd Murmur: bandpass-filtered noise modulated around human speech fundamentals (200-800Hz)
    this.murmurGain = this.ctx.createGain();
    this.murmurGain.gain.setValueAtTime(0.045, this.ctx.currentTime);
    const murmurSource = this.createPinkNoise(this.ctx, 4.0);
    if (murmurSource) {
      const murmurFilter = this.ctx.createBiquadFilter();
      murmurFilter.type = 'bandpass';
      murmurFilter.frequency.setValueAtTime(450, this.ctx.currentTime);
      murmurFilter.Q.setValueAtTime(1.8, this.ctx.currentTime);

      // Subtle LFO modulation to simulate ebb and flow of crowd talking
      const murmurLfo = this.ctx.createOscillator();
      const murmurLfoGain = this.ctx.createGain();
      murmurLfo.frequency.setValueAtTime(0.2, this.ctx.currentTime); // 0.2 Hz swell
      murmurLfoGain.gain.setValueAtTime(0.015, this.ctx.currentTime);
      murmurLfo.connect(murmurLfoGain);
      murmurLfoGain.connect(this.murmurGain.gain);
      murmurLfo.start();
      this.activeSources.push(murmurLfo);

      murmurSource.connect(murmurFilter);
      murmurFilter.connect(this.murmurGain);
      this.murmurGain.connect(this.masterGain);
      murmurSource.start();
      this.activeSources.push(murmurSource);
    }

    // 2. Distant Road Traffic: low-pass rumbling pink noise (40-160Hz) with gentle slow waves
    this.trafficGain = this.ctx.createGain();
    this.trafficGain.gain.setValueAtTime(0.04, this.ctx.currentTime);
    const trafficSource = this.createPinkNoise(this.ctx, 5.0);
    if (trafficSource) {
      const trafficFilter = this.ctx.createBiquadFilter();
      trafficFilter.type = 'lowpass';
      trafficFilter.frequency.setValueAtTime(120, this.ctx.currentTime);

      const trafficLfo = this.ctx.createOscillator();
      const trafficLfoGain = this.ctx.createGain();
      trafficLfo.frequency.setValueAtTime(0.08, this.ctx.currentTime); // slow car passage
      trafficLfoGain.gain.setValueAtTime(0.018, this.ctx.currentTime);
      trafficLfo.connect(trafficLfoGain);
      trafficLfoGain.connect(this.trafficGain.gain);
      trafficLfo.start();
      this.activeSources.push(trafficLfo);

      trafficSource.connect(trafficFilter);
      trafficFilter.connect(this.trafficGain);
      this.trafficGain.connect(this.masterGain);
      trafficSource.start();
      this.activeSources.push(trafficSource);
    }

    // 3. Subtle Generator Hum: faint 50Hz fundamental with 100Hz and 150Hz low-amplitude harmonics
    this.generatorGain = this.ctx.createGain();
    this.generatorGain.gain.setValueAtTime(0.018, this.ctx.currentTime);

    const fundamental = this.ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(50, this.ctx.currentTime); // 50 Hz Nigerian standard mains/generator
    fundamental.connect(this.generatorGain);
    fundamental.start();
    this.activeSources.push(fundamental);

    const harmonic1 = this.ctx.createOscillator();
    harmonic1.type = 'sine';
    harmonic1.frequency.setValueAtTime(100, this.ctx.currentTime);
    const harm1Gain = this.ctx.createGain();
    harm1Gain.gain.setValueAtTime(0.35, this.ctx.currentTime);
    harmonic1.connect(harm1Gain);
    harm1Gain.connect(this.generatorGain);
    harmonic1.start();
    this.activeSources.push(harmonic1);

    this.generatorGain.connect(this.masterGain);
  }

  /**
   * Generates a looped noise buffer for crowd or vehicle rumble.
   */
  private createPinkNoise(ctx: AudioContext, durationSeconds: number): AudioBufferSourceNode | null {
    try {
      const bufferSize = ctx.sampleRate * durationSeconds;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);

      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
        b6 = white * 0.115926;
      }

      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.loop = true;
      return node;
    } catch {
      return null;
    }
  }

  /**
   * Plays a faint, muffled footstep tap (low sand/dirt scuff).
   */
  playOccasionalFootstep(): void {
    if (!this.ctx || !this.masterGain || this._muted) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(90 + Math.random() * 30, now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.06);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(350, now);

      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(now);
      osc.stop(now + 0.08);
    } catch {
      // safe fallback
    }
  }

  /**
   * Plays a faint official station cue: subtle electronic confirmation pip (BVAS)
   * or soft desk paper shuffle.
   */
  playOfficialActivity(): void {
    if (!this.ctx || !this.masterGain || this._muted) return;
    try {
      const now = this.ctx.currentTime;
      const isBeep = Math.random() < 0.45;

      if (isBeep) {
        // Faint, high-pitched short electronic beep (BVAS check)
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(1400, now);

        gain.gain.setValueAtTime(0.012, now);
        gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.08);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.09);
      } else {
        // Soft paper shuffle / document stamp tap
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(180, now);
        osc.frequency.exponentialRampToValueAtTime(60, now + 0.09);

        gain.gain.setValueAtTime(0.02, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(now);
        osc.stop(now + 0.11);
      }
    } catch {
      // safe fallback
    }
  }

  private updateMasterGain(): void {
    if (!this.masterGain || !this.ctx) return;
    const targetGain = this._muted ? 0 : this._volume;
    this.masterGain.gain.setValueAtTime(targetGain, this.ctx.currentTime);
  }

  reset(): void {
    this.dispose();
    this.footstepTimer = 0;
    this.nextFootstepDelay = 6;
    this.officialActivityTimer = 0;
    this.nextOfficialActivityDelay = 14;
  }

  dispose(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Already stopped or disposed
      }
    }
    this.activeSources = [];

    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.ctx = null;
    this.masterGain = this.murmurGain = this.trafficGain = this.generatorGain = null;
    this.isUnlocked = false;
  }
}
