import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { DIFFICULTY_PROFILES, type DifficultyLevel } from '../../core/difficulty/difficultyProfiles';
import { CrowdMood, type CrowdMoodSettings } from './CrowdMood';
import { CROWD_MOOD_EFFECTS } from './crowdMoodEffects';
import { CROWD_MOOD_STATES, type CrowdMoodSample, type CrowdMoodState } from './crowdMoodTypes';

const S = config.mood as CrowdMoodSettings;
const QUIET: CrowdMoodSample = { queueHeld: false, queueClosed: false, queueLength: 1, accreditationDelayed: false, crowdSize: 6 };
const sample = (over: Partial<CrowdMoodSample> = {}): CrowdMoodSample => ({ ...QUIET, ...over });

function make(level: DifficultyLevel | null = 'medium', settings: CrowdMoodSettings = S) {
  const rates = level ? DIFFICULTY_PROFILES[level] : undefined;
  const m = new CrowdMood({ settings, rates: rates ? () => rates : undefined });
  const changes: string[] = [];
  m.events.on('stateChanged', (e) => changes.push(`${e.from}>${e.to}`));
  const run = (seconds: number, s: CrowdMoodSample = QUIET, dt = 0.1) => {
    for (let t = 0; t < seconds - 1e-9; t += dt) m.update(dt, s);
  };
  return { m, changes, run };
}

describe('CrowdMood: a quiet crowd', () => {
  it('starts calm, with effects that change nothing', () => {
    const { m } = make();
    expect(m.state).toBe('calm');
    expect(m.snapshot()).toEqual({ state: 'calm', intensity: 0 });
    expect(m.effects).toEqual({
      chatterIntervalScale: 1,
      moodLineChance: 0,
      fidgetScale: 1,
      postVoteWeights: { leave: 1, observe: 1, socialize: 1, stand_alone: 1 },
      turnAwayChance: 0,
      idleDwellScale: 1,
      cooperation: 1,
    });
  });

  it('stays calm however long nothing happens', () => {
    const { m, run } = make();
    run(600);
    expect(m.state).toBe('calm');
    expect(m.snapshot().intensity).toBe(0);
  });
});

describe('CrowdMood: continuous pressure', () => {
  it('a stalled line worries people up to its ceiling and no further, so it never causes panic by itself', () => {
    const { m, run, changes } = make('medium');
    run(300, sample({ queueHeld: true }));
    expect(m.snapshot().intensity).toBeLessThanOrEqual(S.pressures.queueHeld.ceiling + 1e-6);
    expect(m.snapshot().intensity).toBeGreaterThan(S.pressures.queueHeld.ceiling - 12); // it does get there, minus what drains away
    expect(m.state).toBe('anxious');
    expect(changes).not.toContain('anxious>panicked');
  });

  it.each([
    ['accreditationDelayed', { accreditationDelayed: true }, 'frustrated'],
    ['queueClosed', { queueClosed: true }, 'frustrated'],
    ['longQueue', { queueLength: S.longQueueLength }, 'concerned'],
  ] as const)('%s alone settles at its own, lower level', (_n, s, expected) => {
    const { m, run } = make('medium');
    run(400, sample(s));
    expect(m.state).toBe(expected);
  });

  it('a short line does not worry anyone', () => {
    const { m, run } = make();
    run(120, sample({ queueLength: S.longQueueLength - 1 }));
    expect(m.state).toBe('calm');
  });

  it('pressures stack, each stopping at its own ceiling', () => {
    const a = make('medium');
    a.run(60, sample({ accreditationDelayed: true }));
    const b = make('medium');
    b.run(60, sample({ accreditationDelayed: true, queueHeld: true }));
    expect(b.m.snapshot().intensity).toBeGreaterThan(a.m.snapshot().intensity);
  });
});

describe('CrowdMood: one-off events', () => {
  it('worsening events raise tension and settling events lower it, by their configured amounts at Medium', () => {
    const { m } = make('medium');
    m.apply('rumor');
    expect(m.snapshot().intensity).toBe(S.events.rumor); // an empty crowd and Medium: exactly the configured amount
    m.apply('argument');
    const before = m.snapshot().intensity;
    expect(before).toBe(S.events.rumor + S.events.argument);
    m.apply('assistance_success');
    expect(m.snapshot().intensity).toBeCloseTo(before + S.events.assistance_success, 6);
    m.apply('reassurance');
    m.apply('reassurance');
    expect(m.snapshot().intensity).toBe(0); // cannot go below calm
  });

  it('disorder, an argument and a rumour each move the crowd, disorder the most', () => {
    const intensity = (kind: 'rumor' | 'argument' | 'disorder') => {
      const { m } = make('medium');
      m.apply(kind);
      return m.snapshot().intensity;
    };
    expect(intensity('rumor')).toBeGreaterThan(0);
    expect(intensity('argument')).toBeGreaterThan(intensity('rumor'));
    expect(intensity('disorder')).toBeGreaterThan(intensity('argument'));
  });

  it('panic needs real disorder, not just waiting', () => {
    const { m, run } = make('medium');
    run(120, sample({ queueHeld: true, accreditationDelayed: true, queueClosed: true, queueLength: 6 }));
    expect(m.state).not.toBe('panicked');
    m.apply('disorder');
    m.apply('disorder');
    expect(m.state).toBe('panicked');
  });

  it('is bounded 0..100 and ignores nonsense scales', () => {
    const { m } = make('hard');
    for (let i = 0; i < 40; i++) m.apply('disorder', 5);
    expect(m.snapshot().intensity).toBe(100);
    for (let i = 0; i < 40; i++) m.apply('reassurance', 5);
    expect(m.snapshot().intensity).toBe(0);
    m.apply('rumor', Number.NaN);
    m.apply('rumor', -3);
    expect(m.snapshot().intensity).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(m.snapshot().intensity)).toBe(true);
  });

  it('reports what each event did', () => {
    const { m } = make('medium');
    const seen: { kind: string; change: number }[] = [];
    m.events.on('eventApplied', (e) => seen.push(e));
    m.apply('rumor');
    m.apply('reassurance');
    expect(seen.map((s) => s.kind)).toEqual(['rumor', 'reassurance']);
    expect(seen[0]!.change).toBeGreaterThan(0);
    expect(seen[1]!.change).toBeLessThan(0);
  });
});

describe('CrowdMood: short-term, always drifting back to calm', () => {
  it('settles from the worst moment back to calm on its own', () => {
    const { m, run, changes } = make('medium');
    for (let i = 0; i < 10; i++) m.apply('disorder');
    expect(m.state).toBe('panicked');
    run(120);
    expect(m.state).toBe('calm');
    expect(changes).toContain('anxious>panicked');
    expect(changes.at(-1)).toMatch(/>calm$/);
    expect(m.snapshot().intensity).toBe(0);
  });

  it('after the trouble ends the crowd is calm again within a couple of minutes', () => {
    const { m, run } = make('medium');
    run(60, sample({ queueHeld: true, accreditationDelayed: true }));
    expect(m.state).not.toBe('calm');
    run(120);
    expect(m.state).toBe('calm');
  });

  it('has no memory: the same trouble after a long calm spell does the same thing', () => {
    const trial = () => {
      const { m, run } = make('medium');
      return { m, run };
    };
    const { m, run } = trial();
    run(30, sample({ queueHeld: true }));
    const first = m.snapshot().intensity;
    run(300);
    expect(m.snapshot().intensity).toBe(0);
    run(30, sample({ queueHeld: true }));
    expect(m.snapshot().intensity).toBeCloseTo(first, 6);
  });

  it('ignores a bad time step', () => {
    const { m } = make();
    m.apply('rumor');
    const before = m.snapshot().intensity;
    for (const dt of [0, -1, Number.NaN, Infinity]) m.update(dt, sample({ queueHeld: true }));
    expect(m.snapshot().intensity).toBe(before);
  });
});

describe('CrowdMood: states do not flicker at an edge', () => {
  const still: CrowdMoodSettings = { ...S, decayBase: 0, decayPerPoint: 0, spread: { ...S.spread, rate: 0 } };

  it('is entered at its threshold and left only once a margin below it', () => {
    const m = new CrowdMood({ settings: still });
    m.apply('disorder'); // 18
    m.apply('rumor'); // 26
    m.apply('rumor'); // 34
    m.apply('rumor'); // 42
    expect(m.state).toBe('frustrated');
    m.apply('assistance_success'); // 32 (> 40 - 6 = 34? no: 32 < 34)
    expect(m.state).toBe('concerned');
    m.apply('rumor'); // 40
    expect(m.state).toBe('frustrated');
    m.apply('grumble', -1 as never); // negative scale is ignored
    m.apply('assistance_success', 0.3); // 37: inside the margin, so it stays
    expect(m.snapshot().intensity).toBeCloseTo(37, 6);
    expect(m.state).toBe('frustrated');
  });

  it('can fall several states at once if tension drops far enough', () => {
    const m = new CrowdMood({ settings: still });
    for (let i = 0; i < 5; i++) m.apply('disorder');
    expect(m.state).toBe('panicked');
    for (let i = 0; i < 9; i++) m.apply('reassurance');
    expect(m.state).toBe('calm');
  });
});

describe('CrowdMood: difficulty changes how fast, never what', () => {
  const after = (level: DifficultyLevel, seconds: number) => {
    const { m, run } = make(level);
    run(seconds, sample({ accreditationDelayed: true }));
    return m.snapshot().intensity;
  };

  it('worsens slowest on Easy and fastest on Hard', () => {
    expect(after('easy', 20)).toBeLessThan(after('medium', 20));
    expect(after('medium', 20)).toBeLessThan(after('hard', 20));
  });

  it('settles fastest on Easy and slowest on Hard', () => {
    const left = (level: DifficultyLevel) => {
      const { m, run } = make(level, { ...S });
      m.apply('disorder', 3);
      const start = m.snapshot().intensity;
      run(20);
      return m.snapshot().intensity / start;
    };
    expect(left('easy')).toBeLessThan(left('medium'));
    expect(left('medium')).toBeLessThan(left('hard'));
  });

  it('good news helps more on Easy than on Hard', () => {
    const drop = (level: DifficultyLevel) => {
      const { m } = make(level);
      for (let i = 0; i < 3; i++) m.apply('disorder');
      const before = m.snapshot().intensity;
      m.apply('reassurance');
      return before - m.snapshot().intensity;
    };
    expect(drop('easy')).toBeGreaterThan(drop('medium'));
    expect(drop('medium')).toBeGreaterThan(drop('hard'));
  });

  it('what each state does is the same at every level', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const { m } = make(level);
      for (let i = 0; i < 10; i++) m.apply('disorder');
      expect(m.state).toBe('panicked');
      expect(m.effects).toBe(CROWD_MOOD_EFFECTS.panicked);
    }
  });

  it('the ceilings are the same at every level: Hard gets there sooner, not higher', () => {
    const top = (level: DifficultyLevel) => {
      const { m, run } = make(level);
      run(600, sample({ queueHeld: true }));
      return m.snapshot().intensity;
    };
    for (const level of ['easy', 'medium', 'hard'] as const) expect(top(level)).toBeLessThanOrEqual(S.pressures.queueHeld.ceiling);
  });
});

describe('CrowdMood: spread between people', () => {
  const crowded = (crowdSize: number, level: DifficultyLevel) => {
    const { m } = make(level, { ...S, decayBase: 0, decayPerPoint: 0 });
    m.apply('rumor', 3); // ~24 at Medium: past the point where feelings spread
    const start = m.snapshot().intensity;
    for (let i = 0; i < 100; i++) m.update(0.1, sample({ crowdSize }));
    return m.snapshot().intensity - start;
  };

  it('spreads more in a bigger crowd, and more on Hard than on Easy', () => {
    expect(crowded(8, 'medium')).toBeGreaterThan(crowded(2, 'medium'));
    expect(crowded(8, 'hard')).toBeGreaterThan(crowded(8, 'easy'));
  });

  it('deepens a mood that is there but never starts one, and stops at its cap', () => {
    const { m } = make('hard', { ...S, decayBase: 0, decayPerPoint: 0 });
    for (let i = 0; i < 300; i++) m.update(0.1, sample({ crowdSize: 20 }));
    expect(m.snapshot().intensity).toBe(0);
    m.apply('disorder');
    for (let i = 0; i < 6000; i++) m.update(0.1, sample({ crowdSize: 20 }));
    expect(m.snapshot().intensity).toBeLessThanOrEqual(S.spread.cap + 1e-6);
  });

  it('never pulls a mood down: above the cap, spread simply stops', () => {
    const { m } = make('hard', { ...S, decayBase: 0, decayPerPoint: 0 });
    for (let i = 0; i < 4; i++) m.apply('disorder');
    const high = m.snapshot().intensity;
    expect(high).toBeGreaterThan(S.spread.cap);
    for (let i = 0; i < 100; i++) m.update(0.1, sample({ crowdSize: 20 }));
    expect(m.snapshot().intensity).toBe(high);
  });

  it('a bad moment hits a crowded polling unit harder than an empty one', () => {
    const hit = (crowdSize: number) => {
      const { m } = make('hard');
      m.update(0.1, sample({ crowdSize }));
      const before = m.snapshot().intensity;
      m.apply('argument');
      return m.snapshot().intensity - before;
    };
    expect(hit(10)).toBeGreaterThan(hit(0));
  });

  it('spread alone can never outrun settling: left alone, every mood fades', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const { m, run } = make(level);
      m.apply('disorder', 2);
      run(300, sample({ crowdSize: 20 }));
      expect(m.state, level).toBe('calm');
    }
  });
});

describe('CrowdMood: reset and lifecycle', () => {
  it('reset returns to calm, tells listeners, and works again afterwards', () => {
    const { m, changes } = make();
    for (let i = 0; i < 5; i++) m.apply('disorder');
    let resets = 0;
    m.events.on('reset', () => resets++);
    m.reset();
    expect(resets).toBe(1);
    expect(m.state).toBe('calm');
    expect(m.snapshot().intensity).toBe(0);
    expect(changes.at(-1)).toBe('panicked>calm');
    m.apply('disorder');
    expect(m.snapshot().intensity).toBeGreaterThan(0);
  });

  it('keeps no listeners after dispose', () => {
    const { m } = make();
    m.dispose();
    expect(m.events.listenerCount('stateChanged')).toBe(0);
  });

  it('is its own thing: it does not read or write Civic Trust or Polling Unit Readiness, and is not saved', () => {
    const src = readFileSync(new URL('./CrowdMood.ts', import.meta.url), 'utf8');
    const imports = src.split('\n').filter((l) => l.startsWith('import')).join('\n');
    expect(imports).not.toMatch(/readiness|civic|checkpoint/i);
    expect(src).not.toMatch(/localStorage|toSave|restore\(/);
  });
});

describe('crowd mood effects', () => {
  const E = (s: CrowdMoodState) => CROWD_MOOD_EFFECTS[s];
  const pairs = CROWD_MOOD_STATES.slice(1).map((s, i) => [CROWD_MOOD_STATES[i]!, s] as const);

  it('every state has a row, and calm is neutral', () => {
    for (const s of CROWD_MOOD_STATES) expect(CROWD_MOOD_EFFECTS[s]).toBeDefined();
    expect(E('calm').turnAwayChance).toBe(0);
    expect(E('calm').moodLineChance).toBe(0);
  });

  it.each(pairs)('%s -> %s: more talk, more fidgeting, less cooperation, more turning back', (a, b) => {
    expect(E(b).chatterIntervalScale).toBeLessThan(E(a).chatterIntervalScale);
    expect(E(b).moodLineChance).toBeGreaterThan(E(a).moodLineChance);
    expect(E(b).fidgetScale).toBeGreaterThan(E(a).fidgetScale);
    expect(E(b).cooperation).toBeLessThan(E(a).cooperation);
    expect(E(b).turnAwayChance).toBeGreaterThanOrEqual(E(a).turnAwayChance);
  });

  it('frustrated people gather in groups and stay; anxious and panicked ones want to go', () => {
    expect(E('frustrated').postVoteWeights.socialize).toBeGreaterThan(1);
    expect(E('frustrated').idleDwellScale).toBeGreaterThan(1);
    for (const s of ['anxious', 'panicked'] as const) {
      expect(E(s).postVoteWeights.leave).toBeGreaterThan(1);
      expect(E(s).postVoteWeights.socialize).toBeLessThan(1);
      expect(E(s).idleDwellScale).toBeLessThan(1);
    }
    expect(E('panicked').turnAwayChance).toBeGreaterThan(E('anxious').turnAwayChance);
  });

  it('nobody is turned away with certainty and cooperation never reaches zero', () => {
    for (const s of CROWD_MOOD_STATES) {
      expect(E(s).turnAwayChance).toBeLessThan(0.5);
      expect(E(s).cooperation).toBeGreaterThan(0);
    }
  });
});

describe('difficulty profiles: crowd mood', () => {
  const P = DIFFICULTY_PROFILES;
  it('Easy degrades slower and recovers faster, Hard the reverse, with stronger spread on Hard', () => {
    expect(P.easy.moodDegradationMultiplier).toBeLessThan(P.medium.moodDegradationMultiplier);
    expect(P.medium.moodDegradationMultiplier).toBeLessThan(P.hard.moodDegradationMultiplier);
    expect(P.easy.moodRecoveryMultiplier).toBeGreaterThan(P.medium.moodRecoveryMultiplier);
    expect(P.medium.moodRecoveryMultiplier).toBeGreaterThan(P.hard.moodRecoveryMultiplier);
    expect(P.easy.moodSpreadMultiplier).toBeLessThan(P.medium.moodSpreadMultiplier);
    expect(P.medium.moodSpreadMultiplier).toBeLessThan(P.hard.moodSpreadMultiplier);
    expect(P.medium).toMatchObject({ moodDegradationMultiplier: 1, moodRecoveryMultiplier: 1, moodSpreadMultiplier: 1 });
  });
});
