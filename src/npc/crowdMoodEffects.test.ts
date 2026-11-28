import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { CROWD_MOOD_EFFECTS } from '../election/mood/crowdMoodEffects';
import { CROWD_MOOD_STATES } from '../election/mood/crowdMoodTypes';
import { QueueSystem } from '../election/queue/QueueSystem';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../world/markers';
import { ChatterSystem, type ChatterMood } from './ChatterSystem';
import { Civilian } from './Civilian';
import { ACT_1_CHATTER, MOOD_CHATTER } from './chatterData';
import { PollingPopulationDirector, type PollingPopulationDirectorConfig, type PopulationMood } from './PollingPopulationDirector';

afterEach(() => vi.restoreAllMocks());

describe('mood chatter lines', () => {
  it('have English and Pidgin, exist for every mood that is not calm, and stay neutral and non-violent', () => {
    const forbidden = ['apc', 'pdp', 'tinubu', 'obi', 'atiku', 'buhari', 'kill', 'beat', 'weapon', 'gun'];
    for (const s of CROWD_MOOD_STATES.slice(1)) expect(MOOD_CHATTER.filter((i) => i.moods?.includes(s)).length, s).toBeGreaterThanOrEqual(3);
    expect(MOOD_CHATTER.some((i) => i.moods?.includes('calm'))).toBe(false);
    for (const item of MOOD_CHATTER) {
      expect(item.category).toBe('mood');
      expect(item.text.en && item.text.pcm).toBeTruthy();
      const t = `${item.text.en} ${item.text.pcm}`.toLowerCase();
      for (const w of forbidden) expect(t).not.toMatch(new RegExp(`\\b${w}\\b`));
    }
  });
});

describe('ChatterSystem with a crowd mood', () => {
  const civs = [new Civilian('c1', { x: 1, z: 1, yaw: 0 }, { initialState: 'queued' })];
  const mk = (mood?: () => ChatterMood) => new ChatterSystem({ i18n: new LocalizationService('en'), mood });

  it('says mood lines for the current mood, and only for it', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.01);
    for (const state of CROWD_MOOD_STATES.slice(1)) {
      const e = CROWD_MOOD_EFFECTS[state];
      const chatter = mk(() => ({ state, intervalScale: e.chatterIntervalScale, lineChance: e.moodLineChance }));
      const said = chatter.triggerRandomChatter(0, 0, civs);
      const item = MOOD_CHATTER.find((i) => i.id === said?.id);
      expect(item?.moods, state).toContain(state);
    }
  });

  it('calm is exactly the old behaviour: ordinary talk, and no extra dice rolled', () => {
    const spy = vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const withCalm = mk(() => ({ state: 'calm', intervalScale: 1, lineChance: 0 }));
    const said = withCalm.triggerRandomChatter(0, 0, civs);
    const calls = spy.mock.calls.length;
    expect(ACT_1_CHATTER.some((i) => i.id === said?.id)).toBe(true);
    spy.mockClear();
    mk().triggerRandomChatter(0, 0, civs);
    expect(spy.mock.calls.length).toBe(calls);
  });

  it('sometimes still talks about the weather when worried (the dice decide)', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.99); // above every mood-line chance
    const e = CROWD_MOOD_EFFECTS.anxious;
    const chatter = mk(() => ({ state: 'anxious', intervalScale: e.chatterIntervalScale, lineChance: e.moodLineChance }));
    expect(ACT_1_CHATTER.some((i) => i.id === chatter.triggerRandomChatter(0, 0, civs)?.id)).toBe(true);
  });

  it('a worked-up crowd talks more often (but still one speaker at a time)', () => {
    const lines = (scale: number) => {
      const chatter = new ChatterSystem({
        i18n: new LocalizationService('en'),
        minIntervalSeconds: 10,
        maxIntervalSeconds: 10,
        bubbleDurationSeconds: 2,
        mood: () => ({ state: 'frustrated', intervalScale: scale, lineChance: 0 }),
      });
      let n = 0;
      chatter.events.on('chatterSpoken', () => n++);
      for (let t = 0; t < 200; t += 0.5) chatter.update(0.5, 0, 0, civs);
      return n;
    };
    expect(lines(0.5)).toBeGreaterThan(lines(1) * 1.5);
  });
});

const CFG: PollingPopulationDirectorConfig = {
  initialVoters: 8, minActiveVoters: 4, maxActiveVoters: 12, arrivalIntervalSeconds: [2, 4], arrivalBurstProbability: 0,
  maxQueueSize: 8, maxTotalCivilians: 15, leaveProbability: 0.4, observeProbability: 0.3, socializeProbability: 0.2,
  standAloneProbability: 0.1, preVotePauseProbability: 0,
};
const NEUTRAL: PopulationMood = CROWD_MOOD_EFFECTS.calm;

function makeDirector(mood: () => PopulationMood) {
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(), departureRoute: getQueueDepartureRoute(), stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(), observationPoses: getObservationPoses(),
    settings: { civilianCount: 3, releaseIntervalSeconds: 3, civilianSpeed: 2.5, arriveRadius: 1.0, driftDistance: 8, driftGraceSeconds: 5, autoAdvance: true, maxQueueCapacity: 8 },
  });
  const director = new PollingPopulationDirector({ queue, config: CFG, stations: getPollingStationPoses(), exitRoute: getVoterExitRoute(), observationPoses: getObservationPoses(), mood });
  return { queue, director };
}

/** An arrival standing at the line's approach, ready to join. */
function arriveAtLine(queue: QueueSystem, director: PollingPopulationDirector) {
  const civ = director.forceArrival(true)!;
  const a = queue.approachPoint();
  civ.x = a.x;
  civ.z = a.z;
  civ.walkTo({ x: a.x, z: a.z, yaw: Math.PI }, 'arriving');
  return civ;
}
const step = (queue: QueueSystem, director: PollingPopulationDirector, n = 12) => {
  for (let i = 0; i < n; i++) {
    queue.update(0.05, 0, 40);
    director.update(0.05);
  }
};

describe('PollingPopulationDirector with a crowd mood', () => {
  it('a calm crowd turns nobody back, and never rolls dice for it', () => {
    const { queue, director } = makeDirector(() => NEUTRAL);
    const civ = arriveAtLine(queue, director);
    const spy = vi.spyOn(Math, 'random');
    step(queue, director);
    expect(queue.order).toContain(civ.id);
    expect(spy).not.toHaveBeenCalled();
  });

  it('a panicked crowd can put someone off at the gate: they leave and never join the line', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.01); // under the chance
    const { queue, director } = makeDirector(() => ({ ...NEUTRAL, turnAwayChance: 0.3 }));
    const left: string[] = [];
    director.events.on('civilianDiscouraged', (e) => left.push(e.id));
    const civ = arriveAtLine(queue, director);
    step(queue, director);
    expect(left).toEqual([civ.id]);
    expect(queue.order).not.toContain(civ.id);
    expect(civ.state).toBe('leaving');
  });

  it('...but not if the dice say they stay, and each person is only asked once', () => {
    const { director } = makeDirector(() => ({ ...NEUTRAL, turnAwayChance: 0.3 }));
    const civ = new Civilian('probe', { x: 0, z: 30, yaw: 0 }, { initialState: 'arriving' });
    const ask = () => (director as unknown as { decidesToTurnBack(c: Civilian): boolean }).decidesToTurnBack(civ);
    vi.spyOn(Math, 'random').mockReturnValue(0.99);
    expect(ask()).toBe(false);
    vi.spyOn(Math, 'random').mockReturnValue(0); // would turn back if asked again
    expect(ask()).toBe(false);
    expect(civ.state).toBe('arriving');
  });

  it('nobody already in the line is ever turned away, whatever the mood', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { queue, director } = makeDirector(() => ({ ...NEUTRAL, turnAwayChance: 1 }));
    const before = [...queue.order];
    for (let i = 0; i < 200; i++) {
      queue.update(0.05, 0, 40);
      director.update(0.05);
    }
    // The opening line was served in order, not abandoned.
    expect(director.civilians.filter((c) => before.includes(c.id) && c.state === 'leaving').length).toBe(0);
  });

  it('what people do after voting follows how the crowd feels', () => {
    const run = (w: PopulationMood['postVoteWeights'], r: number) => {
      vi.spyOn(Math, 'random').mockReturnValue(r);
      const { queue, director } = makeDirector(() => ({ ...NEUTRAL, postVoteWeights: w }));
      const c = director.civilians[0]!;
      c.postVoteChoice = 'stand_alone';
      (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(c);
      void queue;
      vi.restoreAllMocks();
      return c.postVoteChoice;
    };
    // Neutral weights keep whatever the voter had already chosen.
    expect(run({ leave: 1, observe: 1, socialize: 1, stand_alone: 1 }, 0.99)).toBe('stand_alone');
    // Anxious: leaving takes most of the odds (0.4x2.6 = 1.04 of 1.64 total).
    expect(run({ leave: 2.6, observe: 0.4, socialize: 0.2, stand_alone: 0.8 }, 0.5)).toBe('leave');
    // Frustrated: socialising is much more likely than before.
    expect(run({ leave: 0.8, observe: 1, socialize: 1.8, stand_alone: 1 }, 0.4 * 0.8 / (0.32 + 0.3 + 0.36 + 0.1) + 0.01 + 0.3 / (0.32 + 0.3 + 0.36 + 0.1))).toBe('socialize');
  });

  it('weighted draws match the weights over many tries', () => {
    const w = { leave: 2.6, observe: 0.4, socialize: 0.2, stand_alone: 0.8 };
    const { director } = makeDirector(() => ({ ...NEUTRAL, postVoteWeights: w }));
    const pick = () => (director as unknown as { pickPostVoteChoice(): string }).pickPostVoteChoice();
    const counts: Record<string, number> = { leave: 0, observe: 0, socialize: 0, stand_alone: 0 };
    let seed = 7;
    vi.spyOn(Math, 'random').mockImplementation(() => ((seed = (seed * 16807) % 2147483647) / 2147483647));
    for (let i = 0; i < 20000; i++) counts[pick()]!++;
    const total = 0.4 * 2.6 + 0.3 * 0.4 + 0.2 * 0.2 + 0.1 * 0.8;
    expect(counts.leave! / 20000).toBeCloseTo((0.4 * 2.6) / total, 1);
    expect(counts.socialize! / 20000).toBeCloseTo((0.2 * 0.2) / total, 1);
  });

  it('neutral weights draw exactly as before: same dice, same answers', () => {
    const { director } = makeDirector(() => NEUTRAL);
    const pick = () => (director as unknown as { pickPostVoteChoice(): string }).pickPostVoteChoice();
    const old = (r: number) => (r < 0.4 ? 'leave' : r < 0.7 ? 'observe' : r < 0.9 ? 'socialize' : 'stand_alone');
    for (let r = 0; r < 1; r += 0.013) {
      vi.spyOn(Math, 'random').mockReturnValue(r);
      expect(pick(), String(r)).toBe(old(r));
      vi.restoreAllMocks();
    }
  });

  it('lingering follows the mood: frustrated people stay longer, anxious ones less', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const timer = (dwell: number) => {
      const { queue, director } = makeDirector(() => ({ ...NEUTRAL, idleDwellScale: dwell }));
      const c = director.civilians[0]!;
      c.postVoteChoice = 'stand_alone';
      (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(c);
      void queue;
      return c.stateTimer;
    };
    expect(timer(1.3)).toBeGreaterThan(timer(1));
    expect(timer(0.45)).toBeLessThan(timer(1));
    expect(timer(1)).toBe(40);
  });

  it('groups last as long as the mood lets people linger', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const duration = (dwell: number) => {
      const { director } = makeDirector(() => ({ ...NEUTRAL, idleDwellScale: dwell }));
      const g = (director as unknown as { createSocialGroup(m: Civilian[], c: { x: number; z: number }): { maxDuration: number } })
        .createSocialGroup([director.civilians[0]!], { x: -6, z: 2 });
      return g.maxDuration;
    };
    expect(duration(1.3)).toBeCloseTo(duration(1) * 1.3, 6);
    expect(duration(0.45)).toBeCloseTo(duration(1) * 0.45, 6);
  });
});
