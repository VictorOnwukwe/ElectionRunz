import { describe, expect, it } from 'vitest';
import { CivicMetric } from './CivicMetric';

const make = (cap = 5) => new CivicMetric({ start: 50, min: 0, max: 100, assistanceCapPerRun: cap });

describe('CivicMetric', () => {
  it('starts at the configured value', () => {
    expect(make().value).toBe(50);
  });

  it('adds a small reward and reports it', () => {
    const m = make();
    const seen: number[] = [];
    m.events.on('changed', ({ delta }) => seen.push(delta));
    expect(m.reward(2, 'help:a')).toBe(2);
    expect(m.value).toBe(52);
    expect(seen).toEqual([2]);
  });

  it('rewards each reason once per run, so it cannot be farmed', () => {
    const m = make();
    expect(m.reward(2, 'help:a')).toBe(2);
    for (let i = 0; i < 20; i++) expect(m.reward(2, 'help:a')).toBe(0);
    expect(m.value).toBe(52);
  });

  it('caps the total that rewards can add', () => {
    const m = make(5);
    m.reward(2, 'a');
    m.reward(2, 'b');
    expect(m.reward(2, 'c')).toBe(1);
    expect(m.reward(2, 'd')).toBe(0);
    expect(m.value).toBe(55);
    expect(m.totalGained).toBe(5);
  });

  it('never goes past the maximum, and ignores zero, negative or invalid rewards', () => {
    const m = new CivicMetric({ start: 99, min: 0, max: 100, assistanceCapPerRun: 50 });
    expect(m.reward(5, 'a')).toBe(1);
    expect(m.value).toBe(100);
    expect(m.reward(0, 'z')).toBe(0);
    expect(m.reward(-3, 'y')).toBe(0);
    expect(m.reward(Number.NaN, 'x')).toBe(0);
    expect(m.value).toBe(100);
  });

  it('penalizes infractions while clamping cleanly at minimum and emitting events', () => {
    const m = new CivicMetric({ start: 5, min: 0, max: 100, assistanceCapPerRun: 20 });
    const events: { value: number; delta: number; reason: string }[] = [];
    m.events.on('changed', (e) => events.push(e));

    const p1 = m.penalize(3, 'disrupt:1');
    expect(p1).toBe(-3);
    expect(m.value).toBe(2);
    expect(events).toEqual([{ value: 2, delta: -3, reason: 'disrupt:1' }]);

    // Clamps at min (0) without going negative
    const p2 = m.penalize(5, 'disrupt:2');
    expect(p2).toBe(-2);
    expect(m.value).toBe(0);

    // Further penalties do nothing once clamped at min
    expect(m.penalize(2, 'disrupt:3')).toBe(0);
    expect(m.value).toBe(0);

    // Invalid penalties are ignored
    expect(m.penalize(0, 'zero')).toBe(0);
    expect(m.penalize(-2, 'neg')).toBe(0);
    expect(m.penalize(Number.NaN, 'nan')).toBe(0);
    expect(m.value).toBe(0);
  });

  it('reset restores the start value, the cap and every reason', () => {
    const m = make(3);
    m.reward(3, 'a');
    expect(m.reward(1, 'b')).toBe(0);
    let resets = 0;
    m.events.on('reset', () => resets++);
    m.reset();
    expect(resets).toBe(1);
    expect(m.value).toBe(50);
    expect(m.totalGained).toBe(0);
    expect(m.reward(3, 'a')).toBe(3);
  });
});
