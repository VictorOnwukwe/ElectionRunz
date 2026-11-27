import { TypedEmitter } from '../../core/TypedEmitter';

export interface CivicMetricOptions {
  readonly start: number;
  readonly min: number;
  readonly max: number;
  /** The most that rewards can add in one run, in total. */
  readonly assistanceCapPerRun: number;
  /** Difficulty: scales what helping earns (read at each reward). The per-run cap still applies. */
  readonly recoveryMultiplier?: () => number;
  /** Difficulty: scales what a civic mistake costs (read at each penalty). */
  readonly lossMultiplier?: () => number;
}

export interface CivicMetricEvents {
  changed: { readonly value: number; readonly delta: number; readonly reason: string };
  reset: Record<string, never>;
}

/**
 * Civic Courage: how willing people are to stay engaged. One number, clamped to a range.
 *
 * It is built to be hard to farm: each positive reward carries a reason id and is granted at most once
 * per run for that id, and all rewards together can add no more than `assistanceCapPerRun`.
 * Negative civic consequences (such as repeatedly attempting to bypass the queue or disrupt flow)
 * deduct from the metric while remaining clamped above `min`.
 */
export class CivicMetric {
  readonly events = new TypedEmitter<CivicMetricEvents>();

  private current: number;
  private gained = 0;
  private readonly granted = new Set<string>();

  constructor(private readonly options: CivicMetricOptions) {
    this.current = options.start;
  }

  get value(): number {
    return this.current;
  }

  get min(): number {
    return this.options.min;
  }

  get max(): number {
    return this.options.max;
  }

  /** How much has been added by rewards this run. */
  get totalGained(): number {
    return this.gained;
  }

  /**
   * Grants a small reward. Returns what was actually added (0 if this reason was already rewarded,
   * the cap was reached, or `delta` is not positive).
   */
  reward(delta: number, reasonId: string): number {
    if (!(delta > 0) || !Number.isFinite(delta)) return 0;
    if (this.granted.has(reasonId)) return 0;
    delta *= this.scale(this.options.recoveryMultiplier);
    const room = Math.min(this.options.assistanceCapPerRun - this.gained, this.options.max - this.current);
    const applied = Math.max(0, Math.min(delta, room));
    this.granted.add(reasonId);
    if (applied <= 0) return 0;
    this.gained += applied;
    this.current += applied;
    this.events.emit('changed', { value: this.current, delta: applied, reason: reasonId });
    return applied;
  }

  /**
   * Deducts a small amount for civic infractions (e.g. repeated queue disruption).
   * Returns what was actually deducted (always <= 0).
   */
  penalize(delta: number, reasonId: string): number {
    if (!(delta > 0) || !Number.isFinite(delta)) return 0;
    delta *= this.scale(this.options.lossMultiplier);
    const room = this.current - this.options.min;
    const deduction = Math.max(0, Math.min(delta, room));
    if (deduction <= 0) return 0;
    this.current -= deduction;
    this.events.emit('changed', { value: this.current, delta: -deduction, reason: reasonId });
    return -deduction;
  }

  private scale(get?: () => number): number {
    const k = get ? get() : 1;
    return Number.isFinite(k) && k > 0 ? k : 1;
  }

  reset(): void {
    this.current = this.options.start;
    this.gained = 0;
    this.granted.clear();
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.events.clear();
  }
}
