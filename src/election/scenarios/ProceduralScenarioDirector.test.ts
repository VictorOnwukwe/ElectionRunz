import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../../core/i18n/translations';

const en = TRANSLATIONS.en as Record<string, string>;
const pcm = TRANSLATIONS.pcm as Record<string, string>;
import { config } from '../../core/config';
import { PollingPopulationDirector } from '../../npc/PollingPopulationDirector';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../../world/markers';
import { VoterAssistance } from '../assistance/VoterAssistance';
import { QueueSystem } from '../queue/QueueSystem';
import { ProceduralScenarioDirector } from './ProceduralScenarioDirector';
import { SCENARIO_IDS, type ScenarioTuning } from './scenarioTypes';

function seeded(seed = 7): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function setup(over: Partial<ScenarioTuning> = {}, canStart = () => true) {
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: {
      civilianCount: 3,
      releaseIntervalSeconds: 5,
      civilianSpeed: 2.5,
      arriveRadius: 1.0,
      driftDistance: 8,
      driftGraceSeconds: 5,
      autoAdvance: true,
      maxQueueCapacity: 8,
    },
  });
  const population = new PollingPopulationDirector({
    queue,
    config: {
      ...config.population,
      initialVoters: 4,
      leaveProbability: 0,
      observeProbability: 0,
      socializeProbability: 0,
      standAloneProbability: 0,
      preVotePauseProbability: 0,
    },
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
  });
  const assistance = new VoterAssistance();
  const tuning: ScenarioTuning = { ...config.scenarios, ...over } as ScenarioTuning;
  const director = new ProceduralScenarioDirector({ queue, population, assistance, tuning, random: seeded(), canStart });
  const run = (seconds: number, dt = 0.1) => {
    for (let t = 0; t < seconds; t += dt) {
      queue.update(dt, 0, 21);
      population.update(dt);
      director.update(dt);
      assistance.update(dt, 0, 21);
    }
  };
  /** Runs until `done()` or the time runs out; returns whether it finished. */
  const runUntil = (done: () => boolean, seconds = 120): boolean => {
    for (let t = 0; t < seconds; t += 0.1) {
      run(0.1);
      if (done()) return true;
    }
    return false;
  };
  return { queue, population, assistance, director, tuning, run, runUntil };
}

describe('ProceduralScenarioDirector: starting cases', () => {
  it.each([
    'wrong_polling_unit',
    'queue_signage_confusion',
    'priority_assistance',
    'fingerprint_fallback',
    'spoiled_ballot',
    'phone_in_cubicle',
  ] as const)('%s becomes a talk-to-able request on a voter', (id) => {
    const { director, assistance, runUntil } = setup();
    director.trigger(id);
    expect(runUntil(() => assistance.openDynamicRequests().length > 0, 240)).toBe(true);
    const req = assistance.openDynamicRequests()[0]!;
    expect(req.id).toContain(id);
    expect(director.snapshot().active.map((a) => a.scenario)).toContain(id);
  });

  it('runs one case at a time', () => {
    const { director, runUntil } = setup();
    director.trigger('wrong_polling_unit');
    expect(runUntil(() => director.snapshot().active.length === 1)).toBe(true);
    expect(director.trigger('priority_assistance')).toEqual({ ok: false, reason: 'busy' });
  });

  it('rejects unknown ids', () => {
    expect(setup().director.trigger('nonsense')).toEqual({ ok: false, reason: 'unknown' });
  });

  it('stays quiet during the opening and while the player is busy', () => {
    const open = setup({ openingQuietSeconds: 30, rollIntervalSeconds: [1, 1], triggerProbability: 1 });
    open.run(25);
    expect(open.director.isIdle).toBe(true);
    const busy = setup({ openingQuietSeconds: 0, rollIntervalSeconds: [1, 1], triggerProbability: 1 }, () => false);
    busy.run(60);
    expect(busy.director.isIdle).toBe(true);
  });
});

describe('ProceduralScenarioDirector: nothing is ever stuck', () => {
  it.each([
    'wrong_polling_unit',
    'queue_signage_confusion',
    'priority_assistance',
    'fingerprint_fallback',
    'spoiled_ballot',
    'phone_in_cubicle',
  ] as const)('%s ends by itself when ignored, and the voter is released', (id) => {
    const { director, population, runUntil } = setup();
    director.trigger(id);
    expect(runUntil(() => director.snapshot().active.length > 0, 240)).toBe(true);
    const civ = population.civilians.find((c) => c.exception?.scenarioId === id)!;
    expect(civ).toBeTruthy();
    expect(runUntil(() => director.isIdle, 240)).toBe(true);
    expect(civ.exception).toBeNull();
    expect(civ.isHeld).toBe(false);
    expect(civ.carrying === 'phone').toBe(false);
  });

  it('a voter helped through the request is marked helped and the case still finishes', () => {
    const { director, assistance, runUntil } = setup();
    director.trigger('queue_signage_confusion');
    expect(runUntil(() => assistance.openDynamicRequests().length > 0)).toBe(true);
    const req = assistance.openDynamicRequests()[0]!;
    // Stand beside them and help.
    const civ = director.civilianIn('queue_signage_confusion')!;
    assistance.update(0.1, civ.x, civ.z);
    expect(assistance.open(req.id)).toBe(true);
    assistance.help();
    expect(runUntil(() => director.isIdle, 120)).toBe(true);
    expect(assistance.statusOf(req.id)).not.toBe('active');
  });

  it('never gives the same voter two cases', () => {
    const { director, runUntil, population } = setup({ globalCooldownSeconds: 0, categoryCooldownSeconds: 0 });
    const seen = new Map<string, number>();
    director.events.on('started', ({ civilianId }) => {
      if (civilianId) seen.set(civilianId, (seen.get(civilianId) ?? 0) + 1);
    });
    for (const id of ['wrong_polling_unit', 'queue_signage_confusion', 'priority_assistance'] as const) {
      director.trigger(id);
      runUntil(() => director.isIdle, 240);
    }
    expect([...seen.values()].every((n) => n === 1)).toBe(true);
    expect(population.civilians.every((c) => c.exception === null)).toBe(true);
  });
});

describe('ProceduralScenarioDirector: equipment trouble and the line cutoff', () => {
  it('a BVAS malfunction pauses progress, then resumes by itself', () => {
    const { director, queue, runUntil } = setup();
    expect(director.trigger('bvas_malfunction')).toEqual({ ok: true, started: true });
    expect(queue.isProgressHeld).toBe(true);
    expect(runUntil(() => director.isIdle, 120)).toBe(true);
    expect(queue.isProgressHeld).toBe(false);
  });

  it('a BVAS malfunction does not release held voters early or leave them held', () => {
    const { director, population, runUntil } = setup();
    director.trigger('bvas_malfunction');
    runUntil(() => director.isIdle, 120);
    expect(population.civilians.some((c) => c.heldFor === 'bvas')).toBe(false);
  });

  it('closing the line refuses new joins but keeps those already in it', () => {
    const { director, queue, population } = setup();
    const before = queue.order.length;
    director.trigger('queue_cutoff');
    expect(queue.isClosed).toBe(true);
    expect(queue.canJoinCivilian()).toBe(false);
    expect(queue.order.length).toBe(before);
    expect(queue.joinPlayer()).toMatchObject({ ok: false, reason: 'closed' });
    const extra = population.forceArrival(true);
    if (extra) expect(queue.joinCivilian(extra)).toMatchObject({ ok: false, reason: 'closed' });
  });

  it('only a couple of late arrivals turn up after the cutoff, and they are turned away', () => {
    const { director, queue, population, run } = setup();
    director.trigger('queue_cutoff');
    const lengthAtClose = queue.length;
    const ids = new Set<string>();
    population.events.on('civilianArrived', ({ id }) => ids.add(id));
    run(240);
    expect(ids.size).toBeLessThanOrEqual((config.population.lateArrivalsAfterCutoff ?? 2) + 1);
    expect(queue.length).toBeLessThanOrEqual(lengthAtClose);
  });

  it('reopening the line lets people join again', () => {
    const { director, queue } = setup();
    director.trigger('queue_cutoff');
    director.clearQueueCutoff();
    expect(queue.isClosed).toBe(false);
    expect(queue.canJoinCivilian()).toBe(queue.length < queue.capacity);
  });

  it('cutoff cannot be started twice', () => {
    const { director } = setup();
    director.trigger('queue_cutoff');
    expect(director.trigger('queue_cutoff')).toEqual({ ok: false, reason: 'already_active' });
  });
});

describe('ProceduralScenarioDirector: fingerprint fallback outcomes', () => {
  it('can end with the voter verified another way', () => {
    const { director, population, runUntil } = setup({ fallbackFailureProbability: 0 });
    director.trigger('fingerprint_fallback');
    expect(runUntil(() => director.snapshot().active.length > 0, 240)).toBe(true);
    const civ = population.civilians.find((c) => c.exception?.scenarioId === 'fingerprint_fallback')!;
    expect(runUntil(() => director.isIdle, 120)).toBe(true);
    expect(civ.state).not.toBe('departed');
    expect(civ.isHeld).toBe(false);
  });

  it('is not a guaranteed pass: the voter can be sent home without anyone being punished', () => {
    const { director, population, runUntil } = setup({ fallbackFailureProbability: 1 });
    director.trigger('fingerprint_fallback');
    expect(runUntil(() => director.snapshot().active.length > 0, 240)).toBe(true);
    const civ = population.civilians.find((c) => c.exception?.scenarioId === 'fingerprint_fallback')!;
    expect(runUntil(() => director.isIdle, 240)).toBe(true);
    expect(civ.hasBallot).toBe(false);
    expect(civ.exception).toBeNull();
  });
});

describe('ProceduralScenarioDirector: frequency control', () => {
  it('respects per-run limits, cooldowns and the gap between cases', () => {
    const { director, run } = setup({
      openingQuietSeconds: 0,
      rollIntervalSeconds: [1, 1],
      triggerProbability: 1,
      globalCooldownSeconds: 60,
      categoryCooldownSeconds: 0,
    });
    const starts: { id: string; at: number }[] = [];
    let now = 0;
    director.events.on('started', ({ scenarioId }) => starts.push({ id: scenarioId, at: now }));
    for (let i = 0; i < 6000; i++) {
      now += 0.1;
      run(0.1);
    }
    const counts = new Map<string, number>();
    for (const s of starts) counts.set(s.id, (counts.get(s.id) ?? 0) + 1);
    for (const [id, n] of counts) {
      const perRun = config.scenarios.cases[id as keyof typeof config.scenarios.cases].perRun;
      expect(n).toBeLessThanOrEqual(perRun);
    }
    for (let i = 1; i < starts.length; i++) expect(starts[i]!.at - starts[i - 1]!.at).toBeGreaterThanOrEqual(59);
  });

  it('does not roll anything when scenarios are disabled', () => {
    const { director, run } = setup({ enabled: false, openingQuietSeconds: 0, rollIntervalSeconds: [1, 1], triggerProbability: 1 });
    run(300);
    expect(director.isIdle).toBe(true);
  });
});

describe('ProceduralScenarioDirector: reset', () => {
  it('hands everything back: voters, line, equipment, requests, counters', () => {
    const { director, queue, population, assistance, runUntil } = setup();
    director.trigger('queue_cutoff');
    director.trigger('bvas_malfunction');
    director.trigger('wrong_polling_unit');
    runUntil(() => assistance.openDynamicRequests().length > 0, 240);
    director.reset();
    expect(queue.isClosed).toBe(false);
    expect(queue.isProgressHeld).toBe(false);
    expect(director.isIdle).toBe(true);
    expect(assistance.openDynamicRequests()).toHaveLength(0);
    expect(population.civilians.every((c) => c.exception === null && !c.isHeld)).toBe(true);
    // And it can run again afterwards.
    expect(director.trigger('bvas_malfunction')).toEqual({ ok: true, started: true });
  });

  it('clears equipment hold and cutoff even when no case instance owns them', () => {
    const { director, queue } = setup();
    queue.setProgressHeld(true);
    queue.closeQueue();
    director.reset();
    expect(queue.isProgressHeld).toBe(false);
    expect(queue.isClosed).toBe(false);
  });

  it('survives several resets in a row', () => {
    const { director, queue } = setup();
    for (let i = 0; i < 3; i++) {
      director.trigger('queue_cutoff');
      director.trigger('bvas_malfunction');
      director.reset();
      expect(queue.isClosed).toBe(false);
      expect(queue.isProgressHeld).toBe(false);
    }
  });
});

describe('scenario copy', () => {
  const keys = Object.keys(en).filter((k) => k.startsWith('scenario.'));

  it('exists in both languages for every scenario key', () => {
    expect(keys.length).toBeGreaterThan(30);
    for (const k of keys) {
      expect(pcm[k], k).toBeTruthy();
    }
    for (const id of SCENARIO_IDS) expect(keys.some((k) => k.startsWith(`scenario.${id}.`))).toBe(true);
  });

  it('stays neutral: no parties, candidates, legal claims or advice to hide or break rules', () => {
    const banned = [
      /\bAPC\b/i, /\bPDP\b/i, /\bLP\b/, /\bNNPP\b/i, /candidate/i, /\bparty\b/i, /\bparties\b/i, /tribunal/i, /\bcourt\b/i,
      /\bhide\b/i, /throw (it )?away/i, /cast (it )?anyway/i, /\bbribe/i, /\billegal/i, /\bfraud/i, /\brigging/i, /\bsue\b/i,
    ];
    for (const k of keys) {
      for (const lang of [en, pcm]) {
        for (const re of banned) expect(re.test(lang[k]!), `${k}: ${lang[k]}`).toBe(false);
      }
    }
  });

  it('keeps the player in a helper role: the help line never has them operate equipment or decide for officials', () => {
    const help = keys.filter((k) => k.endsWith('.help'));
    for (const k of help) {
      expect(/\b(fix|repair|override|approve|accredit)\b/i.test(en[k]!), k).toBe(false);
    }
  });
});
