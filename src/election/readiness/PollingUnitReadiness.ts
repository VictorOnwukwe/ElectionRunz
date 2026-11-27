import { TypedEmitter } from '../../core/TypedEmitter';

/**
 * Polling Unit Readiness: how well organised and resilient the polling unit is, as opposed to Civic
 * Trust (how willing people are to stay engaged). The two never feed each other directly.
 *
 * It is not a score of the player and not a credit score. Later systems will read it to decide
 * infiltration risk, disruption severity, ballot-box-snatching risk and how effective a response is;
 * none of that exists yet. Today it only holds state and changes when another system says so.
 */

export const READINESS_DIMENSIONS = [
  /** Is the crowd calm and orderly (queue holding, no pushing, no panic)? */
  'crowd_stability',
  /** Do people know who belongs where: officials, voters, observers, who may enter? */
  'access_awareness',
  /** Are enough eyes on the process (observers, voters who stayed, the player paying attention)? */
  'observation_coverage',
  /** Do problems get dealt with, or pile up unresolved? */
  'incident_resolution',
  /** Is accurate information winning over rumours? */
  'information_quality',
] as const;

export type ReadinessDimension = (typeof READINESS_DIMENSIONS)[number];
export type ReadinessValues = Readonly<Record<ReadinessDimension, number>>;

export function isReadinessDimension(value: unknown): value is ReadinessDimension {
  return typeof value === 'string' && (READINESS_DIMENSIONS as readonly string[]).includes(value);
}

/** Coarse reading of the overall score, for later systems and the debug view. */
export type ReadinessBand = 'fragile' | 'strained' | 'steady' | 'strong';

export interface ReadinessSettings {
  readonly min: number;
  readonly max: number;
  /** Where every dimension starts. The same at every difficulty. */
  readonly start: ReadinessValues;
  /** Relative weight of each dimension in the overall score. Normalised, so they need not sum to 1. */
  readonly weights: ReadinessValues;
  /** Overall scores below each threshold fall in that band (fragile < strained < steady < strong). */
  readonly bands: { readonly fragileBelow: number; readonly strainedBelow: number; readonly steadyBelow: number };
}

export interface ReadinessRates {
  /** Scales improvements (> 1 = recovers faster). */
  readonly readinessRecoveryMultiplier: number;
  /** Scales degradation (> 1 = falls faster). */
  readonly readinessDegradationMultiplier: number;
}

export interface ReadinessSnapshot {
  /** Weighted overall readiness, within [min, max]. */
  readonly score: number;
  readonly band: ReadinessBand;
  readonly dimensions: ReadinessValues;
}

export interface ReadinessChangedEvent {
  readonly dimension: ReadinessDimension;
  /** The dimension's new value. */
  readonly value: number;
  /** What was actually applied, after difficulty scaling and clamping (negative = degraded). */
  readonly delta: number;
  readonly reason: string;
  /** The overall score after the change. */
  readonly score: number;
}

export interface ReadinessEvents {
  changed: ReadinessChangedEvent;
  /** The overall band changed (e.g. steady -> strained). */
  bandChanged: { readonly from: ReadinessBand; readonly to: ReadinessBand; readonly score: number };
  /** Back to the starting values (new run), or replaced from a save. */
  reset: Record<string, never>;
  restored: Record<string, never>;
}

export interface ChangeOptions {
  /** Apply this reason at most once per run (e.g. a one-off milestone). Default: may repeat. */
  readonly once?: boolean;
}

export interface PollingUnitReadinessOptions {
  readonly settings: ReadinessSettings;
  /** Read at every change, so a locked difficulty is always current. Defaults to 1x both ways. */
  readonly rates?: () => ReadinessRates;
}

/**
 * Holds the five readiness dimensions and the weighted overall score.
 *
 * Changes are explicit: callers say which dimension, which direction, how much, and why
 * (`improve` / `degrade`). Nothing decays or recovers on its own. Difficulty only scales how far a
 * change moves the value; it never moves the value by itself, so choosing Hard costs nothing up front.
 * The UI reads `snapshot()` and listens to events; it owns no state.
 */
export class PollingUnitReadiness {
  readonly events = new TypedEmitter<ReadinessEvents>();

  private values: Record<ReadinessDimension, number>;
  private readonly settings: ReadinessSettings;
  private readonly rates: () => ReadinessRates;
  private readonly weightTotal: number;
  private readonly onceGranted = new Set<string>();
  private lastBand: ReadinessBand;

  constructor(options: PollingUnitReadinessOptions) {
    this.settings = validateSettings(options.settings);
    this.rates = options.rates ?? (() => ({ readinessRecoveryMultiplier: 1, readinessDegradationMultiplier: 1 }));
    this.weightTotal = READINESS_DIMENSIONS.reduce((sum, d) => sum + this.settings.weights[d], 0);
    this.values = this.startValues();
    this.lastBand = this.bandFor(this.score);
  }

  /** Weighted overall readiness. */
  get score(): number {
    let sum = 0;
    for (const d of READINESS_DIMENSIONS) sum += this.values[d] * this.settings.weights[d];
    return clamp(sum / this.weightTotal, this.settings.min, this.settings.max);
  }

  get band(): ReadinessBand {
    return this.bandFor(this.score);
  }

  get min(): number {
    return this.settings.min;
  }

  get max(): number {
    return this.settings.max;
  }

  get(dimension: ReadinessDimension): number {
    return this.values[dimension];
  }

  snapshot(): ReadinessSnapshot {
    const score = this.score;
    return { score, band: this.bandFor(score), dimensions: { ...this.values } };
  }

  /** Raises one dimension. `amount` must be positive. Returns what was actually added (0 if nothing). */
  improve(dimension: ReadinessDimension, amount: number, reason: string, options?: ChangeOptions): number {
    return this.apply(dimension, amount, +1, reason, options);
  }

  /** Lowers one dimension. `amount` must be positive. Returns what was actually removed, as a negative number. */
  degrade(dimension: ReadinessDimension, amount: number, reason: string, options?: ChangeOptions): number {
    return this.apply(dimension, amount, -1, reason, options);
  }

  /** A new run: every dimension back to its starting value. */
  reset(): void {
    this.values = this.startValues();
    this.onceGranted.clear();
    this.lastBand = this.bandFor(this.score);
    this.events.emit('reset', {});
  }

  /**
   * Replaces the values from a save. Unknown, missing or non-finite entries keep their starting value;
   * everything is clamped. Once-only reasons are not saved, so they may apply again after a reload.
   */
  restore(saved: Partial<Record<string, unknown>> | null | undefined): void {
    const next = this.startValues();
    if (saved && typeof saved === 'object') {
      for (const d of READINESS_DIMENSIONS) {
        const v = saved[d];
        if (typeof v === 'number' && Number.isFinite(v)) next[d] = clamp(v, this.settings.min, this.settings.max);
      }
    }
    this.values = next;
    this.lastBand = this.bandFor(this.score);
    this.events.emit('restored', {});
  }

  /** The values to persist (plain numbers only). */
  toSave(): ReadinessValues {
    return { ...this.values };
  }

  dispose(): void {
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private apply(dimension: ReadinessDimension, amount: number, sign: 1 | -1, reason: string, options?: ChangeOptions): number {
    if (!isReadinessDimension(dimension)) return 0;
    if (!(amount > 0) || !Number.isFinite(amount)) return 0;
    const onceKey = `${dimension}:${reason}`;
    if (options?.once && this.onceGranted.has(onceKey)) return 0;

    const rates = this.rates();
    const scale = positiveOr1(sign > 0 ? rates.readinessRecoveryMultiplier : rates.readinessDegradationMultiplier);
    const before = this.values[dimension];
    const after = clamp(before + sign * amount * scale, this.settings.min, this.settings.max);
    if (options?.once) this.onceGranted.add(onceKey);
    const delta = after - before;
    if (delta === 0) return 0;

    this.values[dimension] = after;
    const score = this.score;
    this.events.emit('changed', { dimension, value: after, delta, reason, score });
    const band = this.bandFor(score);
    if (band !== this.lastBand) {
      const from = this.lastBand;
      this.lastBand = band;
      this.events.emit('bandChanged', { from, to: band, score });
    }
    return delta;
  }

  private startValues(): Record<ReadinessDimension, number> {
    const v = {} as Record<ReadinessDimension, number>;
    for (const d of READINESS_DIMENSIONS) v[d] = clamp(this.settings.start[d], this.settings.min, this.settings.max);
    return v;
  }

  private bandFor(score: number): ReadinessBand {
    const b = this.settings.bands;
    if (score < b.fragileBelow) return 'fragile';
    if (score < b.strainedBelow) return 'strained';
    if (score < b.steadyBelow) return 'steady';
    return 'strong';
  }
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function positiveOr1(k: number): number {
  return Number.isFinite(k) && k > 0 ? k : 1;
}

function validateSettings(s: ReadinessSettings): ReadinessSettings {
  if (!(s.max > s.min)) throw new Error('readiness: max must be greater than min');
  for (const d of READINESS_DIMENSIONS) {
    if (!Number.isFinite(s.start[d])) throw new Error(`readiness: start.${d} must be a number`);
    if (!(s.weights[d] >= 0) || !Number.isFinite(s.weights[d])) throw new Error(`readiness: weights.${d} must be >= 0`);
  }
  if (!READINESS_DIMENSIONS.some((d) => s.weights[d] > 0)) throw new Error('readiness: at least one weight must be positive');
  const b = s.bands;
  if (!(b.fragileBelow <= b.strainedBelow && b.strainedBelow <= b.steadyBelow)) {
    throw new Error('readiness: bands must be ordered fragile <= strained <= steady');
  }
  return s;
}
