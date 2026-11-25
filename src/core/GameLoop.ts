/**
 * Owns the requestAnimationFrame cycle. Systems never call rAF themselves;
 * they receive `update(dt)` and `render()` from here.
 */

export interface FrameInfo {
  /** Clamped seconds since the previous frame. Use this for simulation. */
  readonly delta: number;
  /** Unclamped seconds since the previous frame. Diagnostics only. */
  readonly rawDelta: number;
  /** Total clamped seconds simulated since start(). */
  readonly elapsed: number;
  readonly frame: number;
}

export interface GameLoopCallbacks {
  update(frame: FrameInfo): void;
  render(frame: FrameInfo): void;
}

export class GameLoop {
  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private frameCount = 0;
  private readonly info = { delta: 0, rawDelta: 0, elapsed: 0, frame: 0 };

  constructor(
    private readonly callbacks: GameLoopCallbacks,
    private readonly maxDeltaSeconds: number,
  ) {}

  get running(): boolean {
    return this.rafId !== null;
  }

  start(): void {
    if (this.running) return;
    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.tick);
  }

  stop(): void {
    if (this.rafId === null) return;
    cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  /** Resets timing counters. Does not change running state. */
  reset(): void {
    this.elapsed = 0;
    this.frameCount = 0;
    this.lastTime = performance.now();
  }

  private readonly tick = (now: number): void => {
    // Schedule first so a thrown error in a system doesn't silently kill the loop
    // without the caller being able to stop() it.
    this.rafId = requestAnimationFrame(this.tick);

    const rawDelta = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;
    const delta = Math.min(rawDelta, this.maxDeltaSeconds);

    this.elapsed += delta;
    this.frameCount += 1;

    // Reuse one object to avoid per-frame allocation.
    this.info.delta = delta;
    this.info.rawDelta = rawDelta;
    this.info.elapsed = this.elapsed;
    this.info.frame = this.frameCount;

    this.callbacks.update(this.info);
    this.callbacks.render(this.info);
  };
}
