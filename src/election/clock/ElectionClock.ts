import { TypedEmitter } from '../../core/TypedEmitter';

/**
 * The one simulation clock. It owns *how much fictional election-day time has passed* and nothing else:
 * no rendering, no DOM, no phase logic. NPC routines, missions, the director and the HUD read it;
 * none of them keep a timer of their own.
 *
 * Everything here is fictional game time. The start, the milestones and the "closing" time are
 * tuning values chosen for pacing; they are NOT claims about real polling hours or procedure.
 *
 * Rules:
 * - `elapsedSeconds` is monotonic (it only grows, until reset) and is in fictional seconds since the run's clock started.
 * - `update(realDt)` advances it. A paused clock (any pause reason) or one that has not started does not move.
 * - A long frame is clamped, so a lag spike or hidden-tab return never jumps the day forward.
 * - Reading: while a conversation or card is on screen the clock runs slower, from a bounded allowance that
 *   refills slowly. It never freezes, and holding a conversation open cannot be farmed for free time.
 * - Restoring from a save puts the clock back at the saved time and marks earlier milestones as already
 *   fired (silently). Time that passed while the game was closed is never added.
 * - Each milestone fires exactly once per run, in time order (declaration order when simultaneous).
 */

export interface ClockMilestoneDef {
  readonly id: string;
  /** Fictional minutes since midnight. */
  readonly atMinutes: number;
}

export interface ElectionClockSettings {
  /** Fictional minutes since midnight at which the run's clock starts. */
  readonly startMinutes: number;
  /** Fictional seconds per real second (time compression). */
  readonly timeScale: number;
  /** Longest real frame the clock will count; the excess is dropped, not caught up. */
  readonly maxFrameSeconds: number;
  readonly milestones: readonly ClockMilestoneDef[];
  readonly reading: {
    /** Fraction of normal speed while reading (0 < slowFactor <= 1). */
    readonly slowFactor: number;
    /** Most real seconds of slowed time that can be banked. */
    readonly allowanceSeconds: number;
    /** Real seconds of allowance regained per real second not reading. */
    readonly refillPerSecond: number;
  };
}

export interface ClockMilestoneEvent {
  readonly id: string;
  readonly atMinutes: number;
  /** Fictional seconds since the clock started, at the moment the milestone was crossed. */
  readonly elapsedSeconds: number;
}

export interface ElectionClockEvents {
  started: Record<string, never>;
  milestone: ClockMilestoneEvent;
  paused: { readonly reasons: readonly string[] };
  resumed: Record<string, never>;
  reset: Record<string, never>;
  restored: { readonly elapsedSeconds: number };
}

export interface ClockSnapshot {
  readonly started: boolean;
  readonly paused: boolean;
  readonly reading: boolean;
  readonly elapsedSeconds: number;
  readonly minutesOfDay: number;
  readonly firedMilestones: readonly string[];
  readonly pauseReasons: readonly string[];
}

/** HH:MM, 24-hour, wrapping past midnight. */
export function formatClockTime(minutesOfDay: number): string {
  const m = Math.floor(((minutesOfDay % 1440) + 1440) % 1440);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function validateClockSettings(s: ElectionClockSettings): string[] {
  const problems: string[] = [];
  const finite = (n: number) => Number.isFinite(n);
  if (!finite(s.startMinutes)) problems.push('startMinutes must be finite');
  if (!(finite(s.timeScale) && s.timeScale > 0)) problems.push('timeScale must be > 0');
  if (!(finite(s.maxFrameSeconds) && s.maxFrameSeconds > 0)) problems.push('maxFrameSeconds must be > 0');
  if (!(s.reading.slowFactor > 0 && s.reading.slowFactor <= 1)) problems.push('reading.slowFactor must be in (0, 1]');
  if (!(s.reading.allowanceSeconds >= 0)) problems.push('reading.allowanceSeconds must be >= 0');
  if (!(s.reading.refillPerSecond >= 0)) problems.push('reading.refillPerSecond must be >= 0');
  const ids = new Set<string>();
  for (const m of s.milestones) {
    if (!m.id) problems.push('milestone id is empty');
    if (ids.has(m.id)) problems.push(`duplicate milestone id ${m.id}`);
    ids.add(m.id);
    if (!finite(m.atMinutes)) problems.push(`milestone ${m.id} atMinutes must be finite`);
    else if (m.atMinutes < s.startMinutes) problems.push(`milestone ${m.id} is before the clock starts`);
  }
  return problems;
}

interface Milestone {
  readonly id: string;
  readonly atMinutes: number;
  readonly atSeconds: number;
}

export class ElectionClock {
  readonly events = new TypedEmitter<ElectionClockEvents>();

  private readonly milestones: readonly Milestone[];
  private elapsed = 0;
  private isStarted = false;
  private reading = false;
  private allowance: number;
  /** Index of the next milestone to fire; everything before it has fired. */
  private next = 0;
  private readonly pauseReasons = new Set<string>();

  constructor(private readonly settings: ElectionClockSettings) {
    const problems = validateClockSettings(settings);
    if (problems.length > 0) throw new Error(`Invalid clock settings: ${problems.join('; ')}`);
    this.milestones = settings.milestones
      .map((m, i) => ({ m, i }))
      .sort((a, b) => a.m.atMinutes - b.m.atMinutes || a.i - b.i)
      .map(({ m }) => ({ id: m.id, atMinutes: m.atMinutes, atSeconds: (m.atMinutes - settings.startMinutes) * 60 }));
    this.allowance = settings.reading.allowanceSeconds;
  }

  // ----------------------------------------------------------------- reading

  get started(): boolean {
    return this.isStarted;
  }

  get isPaused(): boolean {
    return this.pauseReasons.size > 0;
  }

  get elapsedSeconds(): number {
    return this.elapsed;
  }

  /** Fictional minutes since midnight (fractional). */
  get minutesOfDay(): number {
    return this.settings.startMinutes + this.elapsed / 60;
  }

  get timeText(): string {
    return formatClockTime(this.minutesOfDay);
  }

  get isReading(): boolean {
    return this.reading;
  }

  hasFired(id: string): boolean {
    const i = this.milestones.findIndex((m) => m.id === id);
    return i >= 0 && i < this.next;
  }

  /** True once the clock is at or past `minutes` fictional minutes since midnight. */
  isAtOrAfter(minutes: number): boolean {
    return this.minutesOfDay >= minutes;
  }

  snapshot(): ClockSnapshot {
    return {
      started: this.isStarted,
      paused: this.isPaused,
      reading: this.reading,
      elapsedSeconds: this.elapsed,
      minutesOfDay: this.minutesOfDay,
      firedMilestones: this.milestones.slice(0, this.next).map((m) => m.id),
      pauseReasons: [...this.pauseReasons],
    };
  }

  /** What a checkpoint stores: only the elapsed time. */
  toSave(): number {
    return this.elapsed;
  }

  // ----------------------------------------------------------------- control

  /** Starts the clock at time zero. Idempotent. Fires milestones due at time zero (e.g. polls open). */
  start(): void {
    if (this.isStarted) return;
    this.isStarted = true;
    this.events.emit('started', {});
    this.fireDue();
  }

  /** Pauses for `reason` ('settings', 'hidden', 'pause', ...). Each reason is held separately. */
  pause(reason: string): void {
    const before = this.pauseReasons.size;
    this.pauseReasons.add(reason);
    if (before === 0 && this.pauseReasons.size === 1) this.events.emit('paused', { reasons: [...this.pauseReasons] });
  }

  /** Releases one reason; the clock runs again only when none remain. */
  resume(reason: string): void {
    if (!this.pauseReasons.delete(reason)) return;
    if (this.pauseReasons.size === 0) this.events.emit('resumed', {});
  }

  /** Whether a conversation or card is being read: the clock slows, within the bounded allowance. */
  setReading(on: boolean): void {
    this.reading = on;
  }

  /** Advances by a real frame. No-op while paused or not started. */
  update(realDt: number): void {
    if (!this.isStarted || this.isPaused || !(realDt > 0)) return;
    const dt = Math.min(realDt, this.settings.maxFrameSeconds);
    const { reading } = this.settings;
    let effective = dt; // Real seconds at full speed, after slowing.
    if (this.reading && this.allowance > 0) {
      const slowed = Math.min(dt, this.allowance);
      this.allowance -= slowed;
      effective = slowed * reading.slowFactor + (dt - slowed);
    } else if (!this.reading) {
      this.allowance = Math.min(reading.allowanceSeconds, this.allowance + reading.refillPerSecond * dt);
    }
    this.advance(effective * this.settings.timeScale);
  }

  /** Dev tool: moves the clock forward by fictional seconds, through the normal milestone logic. */
  debugAdvance(gameSeconds: number): void {
    if (!this.isStarted) this.start();
    if (gameSeconds > 0 && Number.isFinite(gameSeconds)) this.advance(gameSeconds);
  }

  /**
   * Puts the clock back at a saved time. Milestones at or before it count as already fired and do not
   * re-fire. Invalid values are treated as "no saved time". Does not add time that passed while unloaded.
   */
  restore(elapsedSeconds: number | undefined): void {
    if (typeof elapsedSeconds !== 'number' || !Number.isFinite(elapsedSeconds) || elapsedSeconds < 0) return;
    this.elapsed = elapsedSeconds;
    this.isStarted = true;
    this.allowance = this.settings.reading.allowanceSeconds;
    this.next = 0;
    while (this.next < this.milestones.length && this.milestones[this.next]!.atSeconds <= this.elapsed) this.next++;
    this.events.emit('restored', { elapsedSeconds });
  }

  /** New run: time zero, nothing fired, not started. Pause reasons belong to their holders and are kept. */
  reset(): void {
    this.elapsed = 0;
    this.isStarted = false;
    this.reading = false;
    this.allowance = this.settings.reading.allowanceSeconds;
    this.next = 0;
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private advance(gameSeconds: number): void {
    this.elapsed += gameSeconds;
    this.fireDue();
  }

  /** Fires every milestone now due, once each, in order. A listener may not make one fire twice. */
  private fireDue(): void {
    while (this.next < this.milestones.length && this.milestones[this.next]!.atSeconds <= this.elapsed) {
      const m = this.milestones[this.next++]!;
      this.events.emit('milestone', { id: m.id, atMinutes: m.atMinutes, elapsedSeconds: this.elapsed });
    }
  }
}
