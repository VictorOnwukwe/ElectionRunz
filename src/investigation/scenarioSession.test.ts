import { describe, expect, it } from 'vitest';
import { CheckpointStore } from '../core/checkpoint/CheckpointStore';
import { MemoryStorage } from '../core/settings/SettingsStore';
import { TRANSLATIONS } from '../core/i18n/translations';
import { QueueSystem } from '../election/queue/QueueSystem';
import { CROWD_MOOD_EFFECTS } from '../election/mood/crowdMoodEffects';
import { PollingPopulationDirector, type PollingPopulationDirectorConfig } from '../npc/PollingPopulationDirector';
import { getObservationPoses, getPollingStationPoses, getQueueDepartureRoute, getQueueSlotPoses, getVoterExitRoute } from '../world/markers';
import { InvestigationRuntime } from './InvestigationRuntime';
import type { CastCandidate } from './ScenarioGenerator';
import { isPersistedInvestigation, ScenarioSession, type PersistedInvestigation } from './ScenarioSession';
import { SCHEDULE_PRESETS } from './scenarioPools';

/** The game's opening population, through the real director and roster (Prompts 37 and 41). */
const CFG: PollingPopulationDirectorConfig = {
  initialVoters: 8,
  minActiveVoters: 2,
  maxActiveVoters: 10,
  arrivalIntervalSeconds: [2, 4],
  arrivalBurstProbability: 0,
  maxQueueSize: 8,
  maxTotalCivilians: 20,
  leaveProbability: 0.1,
  observeProbability: 0.4,
  socializeProbability: 0.3,
  standAloneProbability: 0.2,
  preVotePauseProbability: 0,
  maxPostVoteCivilians: 12,
  reservedQueueThroughput: 5,
};

function makeWorld(runSeed: string) {
  const now = { seconds: 0 };
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: {
      civilianCount: 3,
      releaseIntervalSeconds: 3,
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
    config: CFG,
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    mood: () => CROWD_MOOD_EFFECTS.calm,
    nowSeconds: () => now.seconds,
    runSeed,
  });
  const runtime = new InvestigationRuntime(
    { clockMinutes: () => 9 * 60, availability: (id) => (population.roster.get(id) ? population.roster.availability(id) : 'available') },
    () => now.seconds,
  );
  const forced: { bodyId: string; intention: string; options: object }[] = [];
  const session = new ScenarioSession({
    runtime,
    people: () => {
      const candidates: CastCandidate[] = [];
      const officials: CastCandidate[] = [];
      for (const r of population.roster.records()) {
        const c = { npcId: r.profile.id, bodyId: r.bodyId, roleId: r.profile.roleId, personalityId: r.profile.personalityId, scheduleId: r.profile.scheduleId };
        (r.profile.roleId === 'official' ? officials : candidates).push(c);
      }
      return { candidates, officials };
    },
    forceIntention: (bodyId, intention, options) => {
      forced.push({ bodyId, intention, options });
      population.forceIntention(bodyId, intention, options);
    },
    timing: { clockStartMinutes: 8 * 60 + 30, closeMinutes: 14 * 60 + 30 },
    hasTextKey: (k) => k in TRANSLATIONS.en && k in TRANSLATIONS.pcm,
  });
  return { now, queue, population, runtime, session, forced };
}

describe('ScenarioSession with the real population', () => {
  it('casts real roster people, hands their schedules to the existing intention API, and waits for Act 2', () => {
    const w = makeWorld('session-a');
    expect(w.session.begin('session-a')).toBe(true);
    const g = w.session.generated!;
    for (const b of g.cast) {
      const record = w.population.roster.get(b.npcId)!;
      expect(record.bodyId).toBe(b.bodyId);
      expect(record.profile.roleId).toBe(b.roleId);
      const preset = SCHEDULE_PRESETS[b.schedule];
      if (preset.intention !== 'natural') expect(w.population.getAssignedIntention(b.bodyId)).toBe(preset.intention);
    }
    expect(w.forced.length).toBe(g.cast.filter((b) => SCHEDULE_PRESETS[b.schedule].intention !== 'natural').length);
    // Not active yet: the runtime is empty until the player has voted.
    expect(w.session.isActive).toBe(false);
    expect(w.runtime.scenarioState).toBeNull();
    expect(w.session.activate()).toBe(true);
    expect(w.runtime.scenarioState).toMatchObject({ seed: 'session-a', variantId: g.templateId, revision: 0 });
    expect(w.session.activate()).toBe(true); // idempotent
  });

  it('same seed -> same people and scenario; a new seed re-keys ids and (usually) the story', () => {
    const a = makeWorld('same-1');
    const b = makeWorld('same-1');
    a.session.begin('same-1');
    b.session.begin('same-1');
    expect(JSON.stringify(a.session.generated)).toBe(JSON.stringify(b.session.generated));
    a.population.reset('other-2');
    expect(a.population.runSeed).toBe('other-2');
    a.session.begin('other-2');
    expect(a.session.generated!.cast.every((c) => c.npcId.startsWith('npc:other-2:'))).toBe(true);
    // Reset with the same seed rebuilds identical ids (a resumed run reconstructs the same people).
    b.population.reset();
    b.session.begin('same-1');
    expect(JSON.stringify(b.session.generated)).toBe(JSON.stringify(makeSessionFor('same-1')));
  });

  it('persists seed/variant/revision and the learned snapshot; restore never rerolls', () => {
    const w = makeWorld('persist-1');
    w.session.begin('persist-1');
    expect(w.session.persisted()).toEqual({ seed: 'persist-1', variantId: w.session.generated!.templateId, revision: 0 });
    w.session.activate();
    const witness = w.session.generated!.cast.find((b) => b.slot === 'witness_a')!;
    w.runtime.handleDialogueDomain({
      type: 'knowledge_disclosed',
      npcId: witness.npcId,
      knowledgeId: witness.knowledgeIds[0]!,
      eventId: `knowledge_disclosed:${witness.npcId}:${witness.knowledgeIds[0]}`,
      atSeconds: 100,
      scenarioRevision: 0,
    });
    const saved = JSON.parse(JSON.stringify(w.session.persisted())) as PersistedInvestigation;
    expect(isPersistedInvestigation(saved)).toBe(true);
    expect(saved.snapshot!.evidence).toHaveLength(1);

    // "Reload": a new world built from the saved seed and variant, then the learned state is put back.
    const r = makeWorld(saved.seed);
    r.session.begin(saved.seed, saved.variantId as never);
    expect(r.session.generated!.cast).toEqual(w.session.generated!.cast);
    r.session.activate();
    expect(r.session.restore(saved)).toBe(true);
    expect(r.runtime.evidence.records()).toHaveLength(1);
    // A snapshot from another seed is refused rather than misapplied.
    expect(r.session.restore({ ...saved, seed: 'someone-else' })).toBe(false);
  });

  it('a seed that cannot cast a valid scenario leaves the investigation inert, with reasons', () => {
    const w = makeWorld('tiny-1');
    const tiny = new ScenarioSession({
      runtime: w.runtime,
      people: () => ({ candidates: [], officials: [] }),
      forceIntention: () => undefined,
      timing: { clockStartMinutes: 510, closeMinutes: 870 },
    });
    expect(tiny.begin('tiny-1')).toBe(false);
    expect(tiny.lastIssues.length).toBeGreaterThan(0);
    expect(tiny.activate()).toBe(false);
    expect(tiny.persisted()).toEqual({ seed: 'tiny-1', variantId: 'unavailable', revision: 0 });
  });
});

/** A fresh world's scenario for `seed`, for comparisons. */
function makeSessionFor(seed: string) {
  const w = makeWorld(seed);
  w.session.begin(seed);
  return w.session.generated;
}

describe('checkpoint carries the investigation (save schema stays v1)', () => {
  const persisted: PersistedInvestigation = {
    seed: 'cp-1',
    variantId: 'concern_midday',
    revision: 0,
    snapshot: { version: 1, scenario: { seed: 'cp-1', variantId: 'concern_midday', revision: 0, revisionCount: 0, lastRevisionAtSeconds: null }, rng: {}, objectives: {}, evidence: [], processedEventIds: [] },
  };
  const base = { isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point' as const };

  it('Act 2 saves keep seed, variant, revision and snapshot across a reload', () => {
    const storage = new MemoryStorage();
    const store = new CheckpointStore({ storage });
    store.setInvestigationProvider(() => persisted);
    store.save({ act: 'act2_polling', phase: 'observe_polling', ...base });
    const reloaded = new CheckpointStore({ storage });
    expect(reloaded.state?.investigation).toEqual(persisted);
  });

  it('Act 1 saves keep only seed/variant/revision (no learned state before voting)', () => {
    const storage = new MemoryStorage();
    const store = new CheckpointStore({ storage });
    store.setInvestigationProvider(() => persisted);
    store.save({ phase: 'queue', isAccredited: false, hasBallot: false, hasSelectedVote: false, hasVoted: false, spawnId: 'player_spawn' });
    expect(new CheckpointStore({ storage }).state?.investigation).toEqual({ seed: 'cp-1', variantId: 'concern_midday', revision: 0 });
  });

  it('drops a malformed investigation field but keeps the rest; legacy saves without it still load', () => {
    const storage = new MemoryStorage();
    storage.setItem(
      'election_day_checkpoint_v1',
      JSON.stringify({ version: 1, gameplay: { act: 'act2_polling', phase: 'observe_polling', ...base, investigation: { seed: 'BAD SEED', variantId: 'x', revision: 0 }, timestamp: 1 } }),
    );
    const s = new CheckpointStore({ storage }).state!;
    expect(s.phase).toBe('observe_polling');
    expect(s.investigation).toBeUndefined();
    storage.setItem('election_day_checkpoint_v1', JSON.stringify({ version: 1, gameplay: { phase: 'queue', isAccredited: false, spawnId: 'player_spawn', timestamp: 1 } }));
    expect(new CheckpointStore({ storage }).state?.investigation).toBeUndefined();
  });

  it('never stores a ballot choice alongside the investigation', () => {
    const storage = new MemoryStorage();
    const store = new CheckpointStore({ storage });
    store.setInvestigationProvider(() => persisted);
    store.save({ act: 'act2_polling', phase: 'observe_polling', ...base, pendingPartyId: 'party_x' });
    expect(storage.getItem('election_day_checkpoint_v1')).not.toContain('party_x');
  });
});
