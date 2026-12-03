import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { ElectionClock, formatClockTime, validateClockSettings, type ElectionClockSettings } from './ElectionClock';

const settings: ElectionClockSettings = {
  startMinutes: 600, // 10:00
  timeScale: 60, // 1 real second = 1 fictional minute
  maxFrameSeconds: 0.25,
  milestones: [
    { id: 'b', atMinutes: 610 },
    { id: 'a', atMinutes: 605 },
    { id: 'c', atMinutes: 610 }, // simultaneous with b: declaration order
    { id: 'open', atMinutes: 600 },
  ],
  reading: { slowFactor: 0.25, allowanceSeconds: 2, refillPerSecond: 0.5 },
};

function rig(s = settings) {
  const clock = new ElectionClock(s);
  const fired: string[] = [];
  clock.events.on('milestone', (e) => fired.push(e.id));
  /** Runs `real` real seconds in 0.1 s frames. */
  const run = (real: number) => {
    for (let i = 0; i < Math.round(real / 0.1); i++) clock.update(0.1);
  };
  return { clock, fired, run };
}

describe('ElectionClock', () => {
  it('does not move until started, and fires time-zero milestones on start', () => {
    const { clock, fired, run } = rig();
    run(5);
    expect(clock.elapsedSeconds).toBe(0);
    clock.start();
    clock.start(); // idempotent
    expect(fired).toEqual(['open']);
  });

  it('advances with time compression and formats the time', () => {
    const { clock, run } = rig();
    clock.start();
    run(1); // 1 real s = 60 game s
    expect(clock.elapsedSeconds).toBeCloseTo(60, 5);
    expect(clock.timeText).toBe('10:01');
    expect(formatClockTime(24 * 60 + 5)).toBe('00:05');
  });

  it('fires each milestone once, in time order, simultaneous ones in declaration order', () => {
    const { clock, fired, run } = rig();
    clock.start();
    run(20); // well past 10:10
    run(20);
    expect(fired).toEqual(['open', 'a', 'b', 'c']);
    expect(clock.snapshot().firedMilestones).toEqual(['open', 'a', 'b', 'c']);
    expect(clock.hasFired('c')).toBe(true);
  });

  it('crossing several milestones in one advance fires all of them exactly once', () => {
    const { clock, fired } = rig();
    clock.start();
    clock.debugAdvance(60 * 60);
    clock.debugAdvance(60 * 60);
    expect(fired).toEqual(['open', 'a', 'b', 'c']);
  });

  it('clamps a long frame instead of jumping the day forward', () => {
    const { clock } = rig();
    clock.start();
    clock.update(3600); // an hour-long frame (tab restored, debugger stop)
    expect(clock.elapsedSeconds).toBeCloseTo(0.25 * 60, 5);
  });

  it('pauses per reason and resumes only when every reason is released', () => {
    const { clock, run } = rig();
    clock.start();
    clock.pause('settings');
    clock.pause('hidden');
    run(2);
    expect(clock.elapsedSeconds).toBe(0);
    clock.resume('settings');
    expect(clock.isPaused).toBe(true);
    run(2);
    expect(clock.elapsedSeconds).toBe(0);
    clock.resume('hidden');
    clock.resume('hidden'); // releasing twice is harmless
    run(1);
    expect(clock.elapsedSeconds).toBeCloseTo(60, 5);
  });

  it('slows while reading from a bounded allowance, never freezes, and cannot be farmed', () => {
    const { clock, run } = rig();
    clock.start();
    clock.setReading(true);
    run(1);
    expect(clock.elapsedSeconds).toBeCloseTo(60 * 0.25, 5); // slowed, not frozen
    run(10); // 2 s allowance runs out after 1 more real second; the rest is full speed
    const slowed = 2 * 0.25 * 60;
    const full = 9 * 60;
    expect(clock.elapsedSeconds).toBeCloseTo(slowed + full, 3);
    // Allowance is spent: reading again gives no slowdown until it refills.
    const before = clock.elapsedSeconds;
    run(1);
    expect(clock.elapsedSeconds - before).toBeCloseTo(60, 5);
    clock.setReading(false);
    run(4); // refills 2 s
    clock.setReading(true);
    const t = clock.elapsedSeconds;
    run(1);
    expect(clock.elapsedSeconds - t).toBeCloseTo(15, 5);
  });

  it('restore resumes at the saved time without re-firing earlier milestones or adding offline time', () => {
    const { clock, fired } = rig();
    clock.restore(7 * 60); // 10:07: open and a already past
    expect(fired).toEqual([]);
    expect(clock.started).toBe(true);
    expect(clock.hasFired('a')).toBe(true);
    expect(clock.hasFired('b')).toBe(false);
    clock.debugAdvance(4 * 60);
    expect(fired).toEqual(['b', 'c']);
    clock.restore(-5); // invalid: ignored
    clock.restore(Number.NaN);
    clock.restore(undefined);
    expect(clock.elapsedSeconds).toBeCloseTo(11 * 60, 5);
  });

  it('reset returns to an unstarted zero clock and milestones fire again next run', () => {
    const { clock, fired } = rig();
    clock.start();
    clock.debugAdvance(20 * 60);
    clock.pause('settings');
    clock.reset();
    expect(clock.started).toBe(false);
    expect(clock.elapsedSeconds).toBe(0);
    expect(clock.snapshot().firedMilestones).toEqual([]);
    expect(clock.isPaused).toBe(true); // pause reasons belong to their holders
    clock.resume('settings');
    fired.length = 0;
    clock.start();
    clock.debugAdvance(20 * 60);
    expect(fired).toEqual(['open', 'a', 'b', 'c']);
  });

  it('survives a throwing milestone listener without double-firing', () => {
    const clock = new ElectionClock(settings);
    let calls = 0;
    clock.events.on('milestone', () => {
      calls++;
      throw new Error('listener bug');
    });
    const quiet = console.error;
    console.error = () => {};
    try {
      clock.start();
      clock.debugAdvance(20 * 60);
    } finally {
      console.error = quiet;
    }
    expect(calls).toBe(4);
  });

  it('rejects invalid settings', () => {
    expect(validateClockSettings(settings)).toEqual([]);
    expect(validateClockSettings({ ...settings, timeScale: 0 })).not.toEqual([]);
    expect(validateClockSettings({ ...settings, milestones: [{ id: 'x', atMinutes: 1 }, { id: 'x', atMinutes: 700 }] })).not.toEqual([]);
    expect(() => new ElectionClock({ ...settings, maxFrameSeconds: -1 })).toThrow();
  });

  describe('release configuration', () => {
    it('is valid and a full day lasts 30-40 real minutes', () => {
      expect(validateClockSettings(config.clock)).toEqual([]);
      const close = config.clock.milestones.find((m) => m.id === 'polls_close')!;
      const realMinutes = ((close.atMinutes - config.clock.startMinutes) * 60) / config.clock.timeScale / 60;
      expect(realMinutes).toBeGreaterThanOrEqual(30);
      expect(realMinutes).toBeLessThanOrEqual(40);
    });

    it('crossing polls_close is only a milestone: the clock keeps running', () => {
      const clock = new ElectionClock(config.clock);
      const fired: string[] = [];
      clock.events.on('milestone', (e) => fired.push(e.id));
      clock.start();
      clock.debugAdvance(24 * 3600);
      expect(fired).toEqual(['polls_open', 'midday', 'pre_close', 'polls_close']);
      clock.debugAdvance(60);
      expect(clock.elapsedSeconds).toBeGreaterThan(24 * 3600);
    });
  });
});
