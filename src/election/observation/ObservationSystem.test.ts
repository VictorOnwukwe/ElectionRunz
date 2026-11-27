import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { DIFFICULTY_PROFILES, type DifficultyLevel } from '../../core/difficulty/difficultyProfiles';
import { OBSERVATION_DEFINITIONS } from './observationDefinitions';
import { ObservationSystem, type PlayerView } from './ObservationSystem';
import type {
  NoticedEvent,
  ObservationCues,
  ObservationDefinition,
  ObservationWorld,
  ObservedPerson,
} from './observationTypes';

const T = config.observation;
const DT = 0.1;

function world(over: Partial<{ length: number; closed: boolean; held: boolean; people: ObservedPerson[]; help: ObservationWorld['needingHelp']; fault: boolean }> = {}): ObservationWorld {
  return {
    queue: { length: over.length ?? 0, capacity: 8, closed: over.closed ?? false, held: over.held ?? false, tail: { x: 3.5, z: 8 } },
    people: over.people ?? [],
    needingHelp: over.help ?? [],
    deviceFault: over.fault ?? false,
    places: { gate: { x: 0, z: 16 }, desk: { x: 4, z: -2 }, queueStart: { x: 3.5, z: 6 } },
  };
}

const person = (id: string, x: number, z: number, state: ObservedPerson['state'] = 'loitering', blockedSeconds = 0): ObservedPerson => ({ id, x, z, state, blockedSeconds });

function cuesFor(level: DifficultyLevel): ObservationCues {
  const p = DIFFICULTY_PROFILES[level];
  return { noticeRadius: p.observationNoticeRadius, dwellSeconds: p.observationDwellSeconds, coneHalfAngleDegrees: p.observationConeDegrees, marker: p.observationMarker, contextLine: p.observationContextLine };
}

function rig(opts: { level?: DifficultyLevel; world?: ObservationWorld; allowed?: boolean; clueWorks?: boolean; defs?: readonly ObservationDefinition[] } = {}) {
  const state = { world: opts.world ?? world(), level: opts.level ?? 'medium', allowed: opts.allowed ?? true, clueWorks: opts.clueWorks ?? true };
  const noticed: NoticedEvent[] = [];
  const clues: string[] = [];
  const started: string[] = [];
  const ended: string[] = [];
  const sys = new ObservationSystem({
    definitions: opts.defs ?? OBSERVATION_DEFINITIONS,
    tuning: T,
    world: () => state.world,
    cues: () => cuesFor(state.level),
    canObserve: () => state.allowed,
    deliverClue: (_s, _item) => state.clueWorks,
    random: () => 0,
  });
  sys.events.on('noticed', (e) => noticed.push(e));
  sys.events.on('clueSpoken', (e) => clues.push(e.category));
  sys.events.on('situationStarted', (e) => started.push(e.situationId));
  sys.events.on('situationEnded', (e) => ended.push(e.situationId));
  /** Faces the point from where the player stands. */
  const faceing = (x: number, z: number, from: { x: number; z: number }): PlayerView => ({ x: from.x, z: from.z, yaw: Math.atan2(-(x - from.x), -(z - from.z)) });
  const run = (seconds: number, view: PlayerView) => {
    for (let t = 0; t < seconds - 1e-9; t += DT) sys.update(DT, view);
  };
  return { sys, state, noticed, clues, started, ended, run, faceing };
}

describe('observation definitions: what counts as a situation', () => {
  const detect = (w: ObservationWorld) => {
    const out: ReturnType<typeof Array.prototype.slice> = [];
    for (const d of OBSERVATION_DEFINITIONS) d.detect(w, T, out as never);
    return out as { id: string; category: string; x: number; z: number }[];
  };

  it('a quiet polling unit has nothing to notice', () => {
    expect(detect(world({ length: 2 }))).toEqual([]);
  });

  it('queue pressure: a long line, or a held line with people in it, at the back of the line', () => {
    expect(detect(world({ length: T.queuePressureLength })).map((s) => s.category)).toEqual(['queue_pressure']);
    expect(detect(world({ length: 2, held: true })).map((s) => s.category)).toEqual(['queue_pressure']);
    expect(detect(world({ length: 1, held: true }))).toEqual([]);
    expect(detect(world({ length: 5 }))[0]).toMatchObject({ x: 3.5, z: 8 });
  });

  it('distressed voters: one situation per person who needs help, where they stand', () => {
    const s = detect(world({ help: [{ id: 'a', x: 1, z: 2, civilianId: 'civ_1' }, { id: 'b', x: 5, z: 6, civilianId: null }] }));
    expect(s.map((x) => x.id)).toEqual(['distressed:a', 'distressed:b']);
    expect(s[1]).toMatchObject({ x: 5, z: 6, category: 'distressed_voter' });
  });

  it('blocked access: a closed line, or people held up in each other\'s way away from the line', () => {
    expect(detect(world({ closed: true })).map((s) => s.id)).toEqual(['line_closed']);
    const jam = detect(world({ people: [person('a', 0, 12, 'arriving', T.blockedSeconds), person('b', 1, 12.5, 'leaving', T.blockedSeconds + 1)] }));
    expect(jam.map((s) => s.id)).toEqual(['gate_jam']);
    expect(jam[0]).toMatchObject({ x: 0.5, z: 12.25 });
    // One held-up person, people held up far apart, or line members waiting their turn: not a jam.
    expect(detect(world({ people: [person('a', 0, 12, 'arriving', 9)] }))).toEqual([]);
    expect(detect(world({ people: [person('a', 0, 12, 'arriving', 9), person('b', 9, 12, 'arriving', 9)] }))).toEqual([]);
    expect(detect(world({ people: [person('a', 3.5, 4, 'queued', 20), person('b', 3.5, 5, 'moving_forward', 20)] }))).toEqual([]);
    expect(detect(world({ people: [person('a', 0, 12, 'arriving', 1), person('b', 1, 12, 'arriving', 1)] }))).toEqual([]);
  });

  it('unusual crowd: enough idle people standing close together, centred on them', () => {
    const four = [0, 1, 2, 3].map((i) => person(`p${i}`, -6 + i * 0.5, 2));
    expect(detect(world({ people: four })).map((s) => s.category)).toEqual(['unusual_crowd']);
    expect(detect(world({ people: four.slice(0, 3) }))).toEqual([]);
    const spread = [0, 1, 2, 3].map((i) => person(`p${i}`, -6 + i * 6, 2));
    expect(detect(world({ people: spread }))).toEqual([]);
    // People in the line or walking about are not a crowd.
    expect(detect(world({ people: four.map((p) => ({ ...p, state: 'queued' as const })) }))).toEqual([]);
  });

  it('unattended problem: equipment trouble at the desk', () => {
    const s = detect(world({ fault: true }));
    expect(s).toEqual([expect.objectContaining({ id: 'device_fault', category: 'unattended_problem', x: 4, z: -2 })]);
  });
});

describe('ObservationSystem', () => {
  const FAR_FROM_ANYTHING = { x: 0, z: 25 };

  it('a situation must last a moment before it counts, and a blip never does', () => {
    const r = rig({ world: world({ length: 4 }) });
    r.run(T.startDelaySeconds - 0.6, r.faceing(3.5, 8, { x: 3.5, z: 14 }));
    expect(r.started).toEqual([]);
    r.state.world = world({ length: 0 });
    r.run(1, r.faceing(3.5, 8, { x: 3.5, z: 14 }));
    r.state.world = world({ length: 4 });
    r.run(T.startDelaySeconds - 0.6, r.faceing(3.5, 8, { x: 3.5, z: 14 }));
    expect(r.started).toEqual([]); // the break started it over
    r.run(1.5, r.faceing(3.5, 8, { x: 3.5, z: 14 }));
    expect(r.started).toEqual(['queue_pressure']);
  });

  it('is noticed by being close, facing it, for a moment, and only once', () => {
    const r = rig({ level: 'medium', world: world({ length: 4 }) });
    const view = r.faceing(3.5, 8, { x: 3.5, z: 14 });
    r.run(T.startDelaySeconds + 0.5, FAR_FROM_ANYTHING as PlayerView & { yaw: number } as never);
    expect(r.noticed).toEqual([]);
    r.run(0.5, view);
    expect(r.noticed).toEqual([]); // not long enough yet
    r.run(DIFFICULTY_PROFILES.medium.observationDwellSeconds + 0.3, view);
    expect(r.noticed).toHaveLength(1);
    expect(r.noticed[0]).toMatchObject({ category: 'queue_pressure', situationId: 'queue_pressure', line: 'observe.queuePressure' });
    r.run(10, view);
    expect(r.noticed).toHaveLength(1);
    expect(r.sys.noticedCategories).toEqual(['queue_pressure']);
  });

  it('looking the other way, or being too far, never notices it', () => {
    const r = rig({ level: 'medium', world: world({ length: 4 }) });
    const away: PlayerView = { x: 3.5, z: 14, yaw: Math.PI }; // facing +Z, away from the tail at z=8
    r.run(T.startDelaySeconds + 5, away);
    expect(r.noticed).toEqual([]);
    r.run(5, r.faceing(3.5, 8, { x: 3.5, z: 40 }));
    expect(r.noticed).toEqual([]);
  });

  it('looking away lets it slip from mind', () => {
    const r = rig({ level: 'hard', world: world({ length: 4 }) });
    const at = r.faceing(3.5, 8, { x: 3.5, z: 12 });
    const away: PlayerView = { x: 3.5, z: 12, yaw: Math.PI };
    r.run(T.startDelaySeconds + 0.2, away);
    for (let i = 0; i < 4; i++) {
      r.run(1, at); // 1 s of the 1.8 s needed
      r.run(1, away);
    }
    expect(r.noticed).toEqual([]);
    r.run(2.2, at);
    expect(r.noticed).toHaveLength(1);
  });

  it('difficulty changes how easily it is noticed, never what is there', () => {
    const from = { x: 3.5, z: 8 + 13 }; // 13 m away
    const result = (level: DifficultyLevel) => {
      const r = rig({ level, world: world({ length: 4 }) });
      r.run(T.startDelaySeconds + 0.5, r.faceing(3.5, 8, from));
      r.run(4, r.faceing(3.5, 8, from));
      return { noticed: r.noticed.length, situations: r.sys.snapshot().situations.map((s) => s.id) };
    };
    // 13 m: inside Easy's reach (14 x 1.2 for a long line), outside Medium's (10 x 1.2 = 12) and Hard's (7 x 1.2).
    expect(result('easy').noticed).toBe(1);
    expect(result('medium').noticed).toBe(0);
    expect(result('hard').noticed).toBe(0);
    for (const level of ['easy', 'medium', 'hard'] as const) expect(result(level).situations).toEqual(['queue_pressure']);
  });

  it('lines: Easy and Medium say what was noticed, Hard says nothing, and lines are never closer than the minimum gap', () => {
    const close = { x: 3.5, z: 10 };
    const lineFor = (level: DifficultyLevel) => {
      const r = rig({ level, world: world({ length: 4 }) });
      r.run(T.startDelaySeconds + 0.3, r.faceing(3.5, 8, close));
      r.run(4, r.faceing(3.5, 8, close));
      return r.noticed[0]?.line ?? null;
    };
    expect(lineFor('easy')).toBe('observe.queuePressure');
    expect(lineFor('medium')).toBe('observe.queuePressure');
    expect(lineFor('hard')).toBeNull();

    // Two things noticed within a few seconds: the second is still noticed, but quietly.
    const r = rig({ level: 'easy', world: world({ length: 4, closed: true }) });
    const view = r.faceing(3.5, 7, { x: 3.5, z: 4 }); // the back of the line and the start of it are both ahead
    r.run(T.startDelaySeconds + 0.5, view);
    r.run(3, view);
    expect(r.noticed.length).toBe(2);
    expect(r.noticed.filter((n) => n.line !== null)).toHaveLength(1);
  });

  it('markers: Easy shows them whenever near, Medium briefly once noticed, Hard never', () => {
    const near = { x: 3.5, z: 14 };
    const setup = (level: DifficultyLevel) => {
      const r = rig({ level, world: world({ length: 4 }) });
      r.run(T.startDelaySeconds + 0.3, { x: near.x, z: near.z, yaw: Math.PI });
      return r;
    };
    const easy = setup('easy');
    expect(easy.sys.markers()).toHaveLength(1);
    expect(easy.sys.markers()[0]).toMatchObject({ id: 'queue_pressure', strength: 1 });

    const medium = setup('medium');
    expect(medium.sys.markers()).toHaveLength(0); // seen from afar but not yet noticed
    const view = medium.faceing(3.5, 8, near);
    medium.run(DIFFICULTY_PROFILES.medium.observationDwellSeconds + 0.3, view);
    expect(medium.noticed).toHaveLength(1);
    expect(medium.sys.markers()).toHaveLength(1);
    medium.run(T.briefMarkerSeconds / 2, view);
    const half = medium.sys.markers()[0]!.strength;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(1);
    medium.run(T.briefMarkerSeconds, view);
    expect(medium.sys.markers()).toHaveLength(0); // brief means brief

    const hard = setup('hard');
    hard.run(10, hard.faceing(3.5, 8, near));
    expect(hard.noticed).toHaveLength(1);
    expect(hard.sys.markers()).toHaveLength(0);
  });

  it('things that already have their own marker do not get a second one', () => {
    const r = rig({ level: 'easy', world: world({ help: [{ id: 'a', x: 3.5, z: 12, civilianId: 'civ_1' }] }) });
    r.run(T.startDelaySeconds + 0.5, { x: 3.5, z: 14, yaw: Math.PI });
    expect(r.sys.snapshot().situations).toHaveLength(1);
    expect(r.sys.markers()).toHaveLength(0);
  });

  it('shows at most the nearest few markers', () => {
    const people = [0, 1, 2, 3].map((i) => person(`p${i}`, -6 + i * 0.4, 2));
    const r = rig({ level: 'easy', world: world({ length: 4, closed: true, fault: true, people }) });
    r.run(T.startDelaySeconds + 0.5, { x: 0, z: 6, yaw: 0 });
    expect(r.sys.snapshot().situations.length).toBe(4);
    expect(r.sys.markers().length).toBe(T.maxMarkers);
  });

  it('people nearby speak up on every difficulty, once per situation, without waiting to be noticed', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const r = rig({ level, world: world({ fault: true }) });
      r.run(T.startDelaySeconds + 0.5, { x: 4, z: -2 + T.clueRadius - 1, yaw: Math.PI });
      expect(r.clues, level).toEqual(['unattended_problem']);
      r.run(30, { x: 4, z: -2 + T.clueRadius - 1, yaw: Math.PI });
      expect(r.clues, level).toEqual(['unattended_problem']);
    }
  });

  it('nobody speaks up if the player is out of earshot, and a clue nobody could deliver is tried again', () => {
    const r = rig({ world: world({ fault: true }), clueWorks: false });
    r.run(T.startDelaySeconds + 0.5, { x: 4, z: -2 + T.clueRadius + 5, yaw: Math.PI });
    expect(r.clues).toEqual([]);
    const near: PlayerView = { x: 4, z: 3, yaw: Math.PI };
    r.run(3, near);
    expect(r.clues).toEqual([]); // nobody free to say it
    r.state.clueWorks = true;
    r.run(T.clueGapSeconds, near);
    expect(r.clues).toEqual(['unattended_problem']);
  });

  it('spoken clues are spaced out however many situations there are', () => {
    const r = rig({ world: world({ length: 4, closed: true, fault: true }) });
    const view: PlayerView = { x: 3.5, z: 4, yaw: Math.PI };
    r.run(T.startDelaySeconds + 0.5, view);
    expect(r.clues.length).toBe(1);
    r.run(T.clueGapSeconds - 1, view);
    expect(r.clues.length).toBe(1);
    r.run(T.clueGapSeconds * 3, view);
    expect(r.clues.length).toBe(3);
  });

  it('a situation that ends is forgotten after a moment, and can be noticed again if it returns', () => {
    const r = rig({ level: 'hard', world: world({ fault: true }) });
    const view = r.faceing(4, -2, { x: 4, z: 2 });
    r.run(T.startDelaySeconds + DIFFICULTY_PROFILES.hard.observationDwellSeconds + 1, view);
    expect(r.noticed).toHaveLength(1);
    r.state.world = world();
    r.run(T.endGraceSeconds - 1, view);
    expect(r.ended).toEqual([]); // a short gap does not end it
    r.state.world = world({ fault: true });
    r.run(2, view);
    expect(r.noticed).toHaveLength(1); // same situation, not noticed twice
    r.state.world = world();
    r.run(T.endGraceSeconds + 1, view);
    expect(r.ended).toEqual(['device_fault']);
    r.state.world = world({ fault: true });
    r.run(T.startDelaySeconds + DIFFICULTY_PROFILES.hard.observationDwellSeconds + 1, view);
    expect(r.noticed).toHaveLength(2);
  });

  it('does nothing while the player cannot be observing, and nothing builds up behind a card', () => {
    const r = rig({ level: 'medium', world: world({ fault: true }), allowed: false });
    const view = r.faceing(4, -2, { x: 4, z: 2 });
    r.run(T.startDelaySeconds + 10, view);
    expect(r.noticed).toEqual([]);
    expect(r.clues).toEqual([]);
    expect(r.sys.markers()).toEqual([]);
    r.state.allowed = true;
    r.run(0.3, view);
    expect(r.noticed).toEqual([]); // dwell starts from nothing when observing resumes
    r.run(DIFFICULTY_PROFILES.medium.observationDwellSeconds + 0.2, view);
    expect(r.noticed).toHaveLength(1);
  });

  it('later systems can teach it a new kind of issue', () => {
    const r = rig({ world: world(), defs: [] });
    r.sys.register({
      id: 'rumour',
      category: 'misinformation_talk',
      detect: (_w, _t, out) => out.push({ id: 'rumour:1', definitionId: 'rumour', category: 'misinformation_talk', x: 0, z: 0, severity: 0.4, civilianId: null }),
      noticeKey: 'observe.unusualCrowd',
      clues: [],
      marker: true,
    });
    r.run(T.startDelaySeconds + DIFFICULTY_PROFILES.medium.observationDwellSeconds + 0.5, { x: 0, z: 3, yaw: 0 });
    expect(r.noticed.map((n) => n.category)).toEqual(['misinformation_talk']);
  });

  it('reset forgets what was going on and what was noticed, and it works again afterwards', () => {
    const r = rig({ level: 'easy', world: world({ fault: true }) });
    const view = r.faceing(4, -2, { x: 4, z: 2 });
    r.run(T.startDelaySeconds + 2, view);
    expect(r.sys.noticedCategories.length).toBe(1);
    let resets = 0;
    r.sys.events.on('reset', () => resets++);
    r.sys.reset();
    expect(resets).toBe(1);
    expect(r.sys.noticedCategories).toEqual([]);
    expect(r.sys.snapshot().situations).toEqual([]);
    expect(r.sys.markers()).toEqual([]);
    r.run(T.startDelaySeconds + 2, view);
    expect(r.noticed).toHaveLength(2);
  });

  it('ignores a bad time step', () => {
    const r = rig({ world: world({ fault: true }) });
    for (const dt of [0, -1, Number.NaN]) r.sys.update(dt, { x: 0, z: 0, yaw: 0 });
    expect(r.sys.snapshot().situations).toEqual([]);
  });

  it('keeps no listeners after dispose', () => {
    const r = rig();
    r.sys.dispose();
    expect(r.sys.events.listenerCount('noticed')).toBe(0);
  });
});

describe('acceptance: a player can tell at least three kinds of trouble apart before interacting', () => {
  it.each(['easy', 'medium', 'hard'] as const)('%s: walking the unit, looking at what is going on, notices 3+ different categories', (level) => {
    const people = [0, 1, 2, 3].map((i) => person(`p${i}`, -6 + i * 0.5, 2));
    const r = rig({
      level,
      world: world({ length: 4, fault: true, closed: true, people, help: [{ id: 'lost', x: -3.5, z: 6, civilianId: 'civ_9' }] }),
    });
    // A slow walk past each thing, pausing to look at it. No interaction anywhere.
    const stops: [number, number][] = [[3.5, 8], [4, -2], [3.5, 6], [-6, 2], [-3.5, 6]];
    for (const [sx, sz] of stops) {
      const from = { x: sx + 2, z: sz + 3 };
      r.run(T.startDelaySeconds + 3, r.faceing(sx, sz, from));
    }
    const cats = new Set(r.noticed.map((n) => n.category));
    expect(cats.size).toBeGreaterThanOrEqual(3);
    expect(cats).toContain('queue_pressure');
    expect(r.clues.length).toBeGreaterThan(0); // and people nearby gave something to go on too
  });
});
