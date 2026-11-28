import { TypedEmitter } from '../../core/TypedEmitter';
import { CROWD_MOOD_EFFECTS } from './crowdMoodEffects';
import {
  CROWD_MOOD_STATES,
  type CrowdMoodEffects,
  type CrowdMoodEvent,
  type CrowdMoodSample,
  type CrowdMoodSnapshot,
  type CrowdMoodState,
} from './crowdMoodTypes';

export interface CrowdMoodSettings {
  readonly thresholds: { readonly concerned: number; readonly frustrated: number; readonly anxious: number; readonly panicked: number };
  readonly hysteresis: number;
  readonly decayBase: number;
  readonly decayPerPoint: number;
  readonly pressures: {
    readonly queueHeld: { readonly rate: number; readonly ceiling: number };
    readonly accreditationDelayed: { readonly rate: number; readonly ceiling: number };
    readonly queueClosed: { readonly rate: number; readonly ceiling: number };
    readonly longQueue: { readonly rate: number; readonly ceiling: number };
  };
  readonly longQueueLength: number;
  readonly events: Readonly<Record<CrowdMoodEvent, number>>;
  readonly spread: { readonly rate: number; readonly from: number; readonly cap: number; readonly crowdFull: number; readonly gain: number };
}

/** Difficulty, read live. Scales speed and spread only; the causes and the effects table are the same at every level. */
export interface CrowdMoodRates {
  readonly moodDegradationMultiplier: number;
  readonly moodRecoveryMultiplier: number;
  readonly moodSpreadMultiplier: number;
}

const NEUTRAL_RATES: CrowdMoodRates = { moodDegradationMultiplier: 1, moodRecoveryMultiplier: 1, moodSpreadMultiplier: 1 };

export interface CrowdMoodEvents {
  stateChanged: { readonly from: CrowdMoodState; readonly to: CrowdMoodState };
  /** A one-off thing that moved the crowd (after scaling it may have moved it by less or more than its base amount). */
  eventApplied: { readonly kind: CrowdMoodEvent; readonly change: number };
  reset: Record<string, never>;
}

export interface CrowdMoodOptions {
  readonly settings: CrowdMoodSettings;
  readonly rates?: () => CrowdMoodRates;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * The crowd's short-term mood: calm, concerned, frustrated, anxious or panicked.
 *
 * Inside it is one number (intensity, 0 to 100) that
 *  - rises while something is visibly wrong (a stalled line, a closed line, a long wait), but only up to
 *    that problem's own ceiling, so a stalled line alone worries people without ever causing panic;
 *  - jumps with one-off events (a rumour, an argument, disorder) and falls with good ones (someone helped,
 *    an official reassured people);
 *  - spreads a little between people standing close together, more in a bigger crowd;
 *  - and always drifts back toward calm, faster the more worked up people are.
 *
 * It is deliberately not a score: it is not saved, not totalled, and not read by Civic Trust or Polling Unit
 * Readiness. Difficulty scales how fast it moves (and how far it spreads), never what moves it. Time moves
 * only through `update(dt, sample)`.
 */
export class CrowdMood {
  readonly events = new TypedEmitter<CrowdMoodEvents>();

  private readonly s: CrowdMoodSettings;
  private readonly rates: () => CrowdMoodRates;
  private intensity = 0;
  private current: CrowdMoodState = 'calm';
  private crowdFactor = 0;

  constructor(options: CrowdMoodOptions) {
    this.s = options.settings;
    this.rates = options.rates ?? (() => NEUTRAL_RATES);
  }

  get state(): CrowdMoodState {
    return this.current;
  }

  /** What the current mood does to behaviour. Calm is neutral. */
  get effects(): CrowdMoodEffects {
    return CROWD_MOOD_EFFECTS[this.current];
  }

  snapshot(): CrowdMoodSnapshot {
    return { state: this.current, intensity: this.intensity };
  }

  /**
   * A one-off event. Things that worsen the mood are scaled by the difficulty's degradation rate and by how
   * crowded it is (people feed off each other); things that settle it by the recovery rate. `scale` lets a
   * source say "a small one" or "a big one" (default 1).
   */
  apply(kind: CrowdMoodEvent, scale = 1): void {
    const base = this.s.events[kind] * (Number.isFinite(scale) ? Math.max(0, scale) : 1);
    if (base === 0) return;
    const r = this.rates();
    let change: number;
    if (base > 0) {
      const gain = 1 + this.s.spread.gain * r.moodSpreadMultiplier * this.crowdFactor;
      change = base * r.moodDegradationMultiplier * gain;
    } else {
      change = base * r.moodRecoveryMultiplier;
    }
    const before = this.intensity;
    this.setIntensity(this.intensity + change);
    this.events.emit('eventApplied', { kind, change: this.intensity - before });
  }

  /** Advances the mood by `dt` seconds given what the crowd can see right now. */
  update(dt: number, sample: CrowdMoodSample): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    const r = this.rates();
    const p = this.s.pressures;
    this.crowdFactor = clamp(sample.crowdSize / this.s.spread.crowdFull, 0, 1);

    let t = this.intensity;
    const push = (rate: number, ceiling: number) => {
      if (t < ceiling) t = Math.min(ceiling, t + rate * r.moodDegradationMultiplier * dt);
    };
    if (sample.queueHeld) push(p.queueHeld.rate, p.queueHeld.ceiling);
    if (sample.accreditationDelayed) push(p.accreditationDelayed.rate, p.accreditationDelayed.ceiling);
    if (sample.queueClosed) push(p.queueClosed.rate, p.queueClosed.ceiling);
    if (sample.queueLength >= this.s.longQueueLength) push(p.longQueue.rate, p.longQueue.ceiling);

    // Feelings pass between people who are standing together. It deepens a mood that is already there; it
    // never starts one, and it stops at a cap, so it can only ever make a bad moment a bit worse.
    const sp = this.s.spread;
    if (t > sp.from && t < sp.cap) {
      const along = (t - sp.from) / Math.max(1, sp.cap - sp.from);
      t = Math.min(sp.cap, t + sp.rate * r.moodSpreadMultiplier * this.crowdFactor * along * dt);
    }

    // Always drifting back toward calm, faster the more worked up people are.
    t -= (this.s.decayBase + this.s.decayPerPoint * t) * r.moodRecoveryMultiplier * dt;
    this.setIntensity(t);
  }

  /** A new run (or Act 2 beginning): the crowd starts calm. */
  reset(): void {
    const from = this.current;
    this.intensity = 0;
    this.current = 'calm';
    this.crowdFactor = 0;
    if (from !== 'calm') this.events.emit('stateChanged', { from, to: 'calm' });
    this.events.emit('reset', {});
  }

  dispose(): void {
    this.events.clear();
  }

  private setIntensity(v: number): void {
    this.intensity = clamp(Number.isFinite(v) ? v : 0, 0, 100);
    const next = this.resolveState(this.intensity);
    if (next !== this.current) {
      const from = this.current;
      this.current = next;
      this.events.emit('stateChanged', { from, to: next });
    }
  }

  /** Enter a state at its threshold; leave it only once `hysteresis` below, so a mood does not flicker at an edge. */
  private resolveState(v: number): CrowdMoodState {
    const th = this.s.thresholds;
    const enter: Record<CrowdMoodState, number> = { calm: 0, concerned: th.concerned, frustrated: th.frustrated, anxious: th.anxious, panicked: th.panicked };
    const idx = (st: CrowdMoodState) => CROWD_MOOD_STATES.indexOf(st);
    let level = 0;
    for (let i = CROWD_MOOD_STATES.length - 1; i >= 0; i--) {
      if (v >= enter[CROWD_MOOD_STATES[i]!]) {
        level = i;
        break;
      }
    }
    const cur = idx(this.current);
    if (level >= cur) return CROWD_MOOD_STATES[level]!;
    // Falling: stay in the current state until tension is a margin below its entry point.
    let i = cur;
    while (i > 0 && v < enter[CROWD_MOOD_STATES[i]!] - this.s.hysteresis) i--;
    level = i;
    return CROWD_MOOD_STATES[level]!;
  }
}
