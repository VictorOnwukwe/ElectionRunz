import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { DifficultyService } from '../../core/difficulty/DifficultyService';
import { DIFFICULTY_LEVELS, DIFFICULTY_PROFILES } from '../../core/difficulty/difficultyProfiles';
import { CivicMetric } from '../civic/CivicMetric';
import {
  PollingUnitReadiness,
  READINESS_DIMENSIONS,
  type ReadinessChangedEvent,
  type ReadinessSettings,
} from './PollingUnitReadiness';

const even = (v: number) => Object.fromEntries(READINESS_DIMENSIONS.map((d) => [d, v])) as Record<(typeof READINESS_DIMENSIONS)[number], number>;
const SETTINGS: ReadinessSettings = {
  min: 0,
  max: 100,
  start: even(60),
  weights: even(1),
  bands: { fragileBelow: 30, strainedBelow: 50, steadyBelow: 75 },
};
const make = (over: Partial<ReadinessSettings> = {}, rates?: ConstructorParameters<typeof PollingUnitReadiness>[0]['rates']) =>
  new PollingUnitReadiness({ settings: { ...SETTINGS, ...over }, rates });

describe('PollingUnitReadiness', () => {
  it('starts every dimension at its configured value, with a weighted overall score and band', () => {
    const r = make();
    for (const d of READINESS_DIMENSIONS) expect(r.get(d)).toBe(60);
    expect(r.score).toBe(60);
    expect(r.band).toBe('steady');
    expect(r.snapshot()).toEqual({ score: 60, band: 'steady', dimensions: even(60) });
  });

  it('weights are configurable and normalised; a zero weight does not count', () => {
    const r = make({ weights: { ...even(0), crowd_stability: 3, information_quality: 1 } });
    r.degrade('crowd_stability', 40, 't'); // 20
    r.degrade('access_awareness', 60, 't'); // weight 0: ignored by the score
    expect(r.score).toBeCloseTo((20 * 3 + 60 * 1) / 4);
  });

  it('is bounded: dimensions and score stay within min..max', () => {
    const r = make();
    expect(r.improve('crowd_stability', 500, 'big')).toBe(40);
    expect(r.get('crowd_stability')).toBe(100);
    expect(r.improve('crowd_stability', 5, 'more')).toBe(0);
    for (const d of READINESS_DIMENSIONS) r.degrade(d, 1000, 'collapse');
    expect(r.score).toBe(0);
    expect(r.band).toBe('fragile');
    expect(r.degrade('crowd_stability', 1, 'floor')).toBe(0);
  });

  it('updates are explicit and validated: direction comes from the method, bad input is ignored', () => {
    const r = make();
    expect(r.improve('observation_coverage', 5, 'observer_arrived')).toBe(5);
    expect(r.degrade('observation_coverage', 3, 'observer_left')).toBe(-3);
    for (const bad of [0, -5, Number.NaN, Infinity]) {
      expect(r.improve('observation_coverage', bad, 'bad')).toBe(0);
      expect(r.degrade('observation_coverage', bad, 'bad')).toBe(0);
    }
    // @ts-expect-error: not a dimension
    expect(r.improve('vibes', 5, 'bad')).toBe(0);
    expect(r.get('observation_coverage')).toBe(62);
  });

  it('nothing changes on its own: there is no decay, recovery or tick', () => {
    const r = make();
    const before = r.snapshot();
    expect('update' in r).toBe(false);
    expect(r.snapshot()).toEqual(before);
  });

  it('emits changed with what was really applied, and bandChanged when the band moves', () => {
    const r = make();
    const changes: ReadinessChangedEvent[] = [];
    const bands: unknown[] = [];
    r.events.on('changed', (e) => changes.push(e));
    r.events.on('bandChanged', (e) => bands.push(e));
    r.degrade('incident_resolution', 5, 'unresolved_case');
    expect(changes).toEqual([{ dimension: 'incident_resolution', value: 55, delta: -5, reason: 'unresolved_case', score: 59 }]);
    expect(bands).toEqual([]);
    for (const d of READINESS_DIMENSIONS) r.degrade(d, 15, 'pressure');
    expect(bands).toEqual([expect.objectContaining({ from: 'steady', to: 'strained' })]);
    expect((bands[0] as { score: number }).score).toBeLessThan(50);
    r.improve('crowd_stability', 100, 'x');
    r.improve('crowd_stability', 1, 'at max'); // clamped: no event
    expect(changes.at(-1)!.reason).toBe('x');
  });

  it('a reason marked once applies only once per run, and again after a reset', () => {
    const r = make();
    expect(r.improve('access_awareness', 4, 'signage_fixed', { once: true })).toBe(4);
    expect(r.improve('access_awareness', 4, 'signage_fixed', { once: true })).toBe(0);
    expect(r.improve('access_awareness', 4, 'signage_fixed')).toBe(4); // without once it may repeat
    r.reset();
    expect(r.improve('access_awareness', 4, 'signage_fixed', { once: true })).toBe(4);
  });

  it('difficulty scales how far changes move it, read live', () => {
    let level: 'easy' | 'medium' | 'hard' = 'hard';
    const r = make({}, () => DIFFICULTY_PROFILES[level]);
    expect(r.degrade('crowd_stability', 10, 'push')).toBeCloseTo(-10 * DIFFICULTY_PROFILES.hard.readinessDegradationMultiplier);
    expect(r.improve('crowd_stability', 10, 'calm')).toBeCloseTo(10 * DIFFICULTY_PROFILES.hard.readinessRecoveryMultiplier);
    level = 'easy';
    expect(r.degrade('information_quality', 10, 'rumour')).toBeCloseTo(-10 * DIFFICULTY_PROFILES.easy.readinessDegradationMultiplier);
    // Unusable multipliers fall back to 1x rather than freezing or inverting readiness.
    const broken = make({}, () => ({ readinessRecoveryMultiplier: 0, readinessDegradationMultiplier: Number.NaN }));
    expect(broken.improve('crowd_stability', 10, 'x')).toBe(10);
    expect(broken.degrade('crowd_stability', 10, 'x')).toBe(-10);
  });

  it('choosing Hard does not reduce readiness by itself: every level starts at the same values', () => {
    const starts = DIFFICULTY_LEVELS.map((level) => {
      const difficulty = new DifficultyService({ initial: level });
      const r = new PollingUnitReadiness({ settings: config.readiness, rates: () => difficulty.profile });
      difficulty.lock();
      return r.snapshot();
    });
    expect(starts[1]).toEqual(starts[0]);
    expect(starts[2]).toEqual(starts[0]);
    // And the profiles only hold rates: Hard degrades faster and recovers slower, Easy the reverse.
    const p = DIFFICULTY_PROFILES;
    expect(p.hard.readinessDegradationMultiplier).toBeGreaterThan(p.medium.readinessDegradationMultiplier);
    expect(p.medium.readinessDegradationMultiplier).toBeGreaterThan(p.easy.readinessDegradationMultiplier);
    expect(p.hard.readinessRecoveryMultiplier).toBeLessThan(p.easy.readinessRecoveryMultiplier);
  });

  it('is independent of Civic Trust in both directions', () => {
    const civic = new CivicMetric({ ...config.civic });
    const r = new PollingUnitReadiness({ settings: config.readiness });
    const before = r.snapshot();
    civic.reward(5, 'helped');
    civic.penalize(3, 'disrupted');
    expect(r.snapshot()).toEqual(before);
    const c = civic.value;
    r.degrade('crowd_stability', 30, 'scuffle');
    expect(civic.value).toBe(c);
  });

  it('reset returns to the start values and says so', () => {
    const r = make();
    let resets = 0;
    r.events.on('reset', () => resets++);
    r.degrade('crowd_stability', 30, 'x');
    r.reset();
    expect(r.snapshot()).toEqual(make().snapshot());
    expect(resets).toBe(1);
  });

  it('restores from a save safely: junk is ignored, values are clamped, missing ones start fresh', () => {
    const r = make();
    let changed = 0;
    r.events.on('changed', () => changed++);
    r.restore({ crowd_stability: 12, access_awareness: 900, observation_coverage: 'high', information_quality: Number.NaN, bogus: 5 });
    expect(r.get('crowd_stability')).toBe(12);
    expect(r.get('access_awareness')).toBe(100);
    expect(r.get('observation_coverage')).toBe(60);
    expect(r.get('incident_resolution')).toBe(60);
    expect(r.get('information_quality')).toBe(60);
    expect(changed).toBe(0); // a restore is not a gameplay change
    r.restore(undefined);
    expect(r.snapshot()).toEqual(make().snapshot());
    expect(r.toSave()).toEqual(even(60));
  });

  it('refuses unusable settings', () => {
    expect(() => make({ min: 10, max: 10 })).toThrow(/max/);
    expect(() => make({ weights: even(0) })).toThrow(/weight/);
    expect(() => make({ weights: { ...even(1), crowd_stability: -1 } })).toThrow(/weights.crowd_stability/);
    expect(() => make({ bands: { fragileBelow: 60, strainedBelow: 50, steadyBelow: 75 } })).toThrow(/bands/);
  });

  it('the shipped config is valid and covers every dimension', () => {
    const r = new PollingUnitReadiness({ settings: config.readiness });
    for (const d of READINESS_DIMENSIONS) {
      expect(config.readiness.weights[d]).toBeGreaterThan(0);
      expect(r.get(d)).toBe(config.readiness.start[d]);
    }
  });
});
