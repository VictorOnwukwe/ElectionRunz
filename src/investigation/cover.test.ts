import { describe, expect, it } from 'vitest';
import { CheckpointStore } from '../core/checkpoint/CheckpointStore';
import { DIFFICULTY_PROFILES, type DifficultyLevel } from '../core/difficulty/difficultyProfiles';
import { TRANSLATIONS } from '../core/i18n/translations';
import { MemoryStorage } from '../core/settings/SettingsStore';
import { DialogueEngine, REACTION_LEAVE_CHOICE_ID, type DialogueEndReason } from '../dialogue/DialogueEngine';
import { BASIC_DIALOGUE, BASIC_DIALOGUE_ID } from '../dialogue/dialogueContent';
import { DEV_INVESTIGATION_DIALOGUE, DEV_INVESTIGATION_DIALOGUE_ID, DEV_INVESTIGATION_TEXT } from '../dialogue/devInvestigationFixture';
import { CoverIntegrity, DEFAULT_COVER_POLICY } from './CoverIntegrity';
import { InvestigationRuntime } from './InvestigationRuntime';
import type { CastCandidate } from './ScenarioGenerator';
import { ScenarioSession, type PersistedInvestigation, type RevisionRequestResult } from './ScenarioSession';
import {
  baseTemplateOf,
  CLAIM_PLANS_CHANGED,
  CLAIM_VISITORS,
  OBJ_CORROBORATE,
  OBJ_HEAR,
  OBJ_PURPOSE,
  OBJ_RECHECK,
  OBJ_REPORT,
  OBJ_REPORT_REVISED,
  REPORT_ROLE,
  SCENARIO_MISSION_ID,
  VARIANT_TEMPLATES,
  type CastSlotId,
  type VariantTemplateId,
} from './scenarioPools';

/** Opening population as the game registers it (same as the generator tests). */
function openingCast(seed: string): { candidates: CastCandidate[]; officials: CastCandidate[] } {
  const roles = ['voter', 'voter', 'voter', 'voter', 'voter', 'observer', 'local_resident', 'vendor'];
  const candidates = roles.map((roleId, i) => ({
    npcId: `npc:${seed}:${i + 1}`,
    bodyId: `civ_0${i + 1}`,
    roleId,
    personalityId: ['warm', 'reserved', 'direct', 'patient'][i % 4]!,
    scheduleId: roleId,
  }));
  const officials = ['official_apo_accreditation', 'official_apo_ballot', 'official_presiding_officer'].map((bodyId, i) => ({
    npcId: `npc:${seed}:${9 + i}`,
    bodyId,
    roleId: 'official',
    personalityId: 'direct',
    scheduleId: 'official',
  }));
  return { candidates, officials };
}

const TIMING = { clockStartMinutes: 8 * 60 + 30, closeMinutes: 14 * 60 + 30 };
const hasTextKey = (k: string) => k in TRANSLATIONS.en && k in TRANSLATIONS.pcm;

/** The game's wiring, without the scene: session + runtime + cover + dialogue engine, on a hand-driven clock. */
function rig(seed: string, variant?: VariantTemplateId, difficulty: DifficultyLevel = 'medium', saved?: PersistedInvestigation) {
  const clock = { minutes: 9 * 60 + 30, seconds: 3600 };
  const profile = DIFFICULTY_PROFILES[difficulty];
  const people = openingCast(seed);
  const runtime = new InvestigationRuntime({ clockMinutes: () => clock.minutes, availability: () => 'available' }, () => clock.seconds);
  const session = new ScenarioSession({ runtime, people: () => people, forceIntention: () => {}, timing: TIMING, hasTextKey });
  const start = saved ? (baseTemplateOf(saved.variantId) ?? undefined) : variant;
  if (!session.begin(seed, start)) throw new Error(`seed ${seed} produced no scenario`);
  session.activate();
  const cover = new CoverIntegrity({
    allegianceOf: (id) => runtime.allegianceOf(id),
    atSeconds: () => clock.seconds,
    signalScale: () => profile.coverSignalScale,
    cueClarity: () => profile.coverCueClarity,
  });
  if (saved) {
    session.restore(saved);
    cover.restore(saved.cover);
  }
  const revisions: RevisionRequestResult[] = [];
  cover.events.on('exposed', () => revisions.push(session.requestRevision(clock.minutes, clock.seconds)));
  const roleOf = new Map([...people.candidates, ...people.officials].map((c) => [c.npcId, c]));
  const engine = new DialogueEngine({
    graphs: [BASIC_DIALOGUE, DEV_INVESTIGATION_DIALOGUE],
    world: {
      availability: () => 'available',
      personality: (id) => roleOf.get(id)?.personalityId,
      role: (id) => roleOf.get(id)?.roleId,
      mood: () => 'calm',
      queueState: () => 'steady',
      knows: (id, k) => runtime.knows(id, k),
      evidenceAtLeast: (c, m) => runtime.evidence.isAtLeast(c, m),
      objectiveStatus: (id) => runtime.missions.statusOf(id),
      clockMinutes: () => clock.minutes,
      atSeconds: () => clock.seconds,
      scenarioRevision: () => runtime.scenarioState?.revision ?? 0,
      declines: (id) => (cover.hasWithdrawn(id) ? 'dialogue.cover.avoid' : null),
    },
  });
  let intent: string | undefined;
  const reactions: string[] = [];
  const ended: DialogueEndReason[] = [];
  engine.events.on('chose', (e) => (intent = e.intent));
  engine.events.on('ended', (e) => ended.push(e.reason));
  engine.events.on('domain', ({ event }) => {
    runtime.handleDialogueDomain(event);
    const r = cover.handleSignal(event, intent);
    if (!r) return;
    reactions.push(r.lineKey);
    engine.react(r.npcId, r.lineKey, r.kind === 'withdraw');
  });
  const g = session.generated!;
  const who = (slot: CastSlotId) => g.cast.find((b) => b.slot === slot)?.npcId;
  /** Opens the fixture, asks one question (from the ask node), returns the line shown after it. */
  const ask = (npcId: string, choiceId: 'c_dev_unusual' | 'c_dev_plans' | 'c_dev_changed') => {
    const started = engine.start(npcId, DEV_INVESTIGATION_DIALOGUE_ID, { resume: false });
    if (!started.ok) return { started, line: null as string | null };
    engine.choose('c_dev_ask');
    engine.choose(choiceId);
    const line = engine.view()?.lineKey ?? null;
    const choices = engine.view()?.choices.map((c) => c.id) ?? [];
    if (engine.isActive) {
      if (choices.includes(REACTION_LEAVE_CHOICE_ID)) engine.choose(REACTION_LEAVE_CHOICE_ID);
      else engine.cancel('user');
    }
    return { started, line, choices };
  };
  const tell = (npcId: string, knowledgeId: string) =>
    runtime.handleDialogueDomain({ type: 'knowledge_disclosed', npcId, knowledgeId, eventId: `knowledge_disclosed:${npcId}:${knowledgeId}`, atSeconds: clock.seconds, scenarioRevision: runtime.scenarioState?.revision ?? 0 });
  const status = (id: string) => runtime.missions.statusOf(id);
  /** Learn the visitors (two independent witnesses) and the purpose (two insiders), the clean pre-revision path. */
  const learnAll = () => {
    tell(who('witness_a')!, 'know_witness_a');
    const b = g.cast.find((x) => x.slot === 'witness_c') ?? g.cast.find((x) => x.slot === 'witness_b')!;
    tell(b.npcId, b.knowledgeIds[0]!);
    tell(who('insider')!, 'know_insider');
    tell(who('confirmer')!, 'know_confirmer');
  };
  return { clock, runtime, session, cover, engine, revisions, reactions, ended, g, who, ask, tell, status, learnAll, people };
}

/** First seed (from a fixed list) that gives a credible scenario. */
const CREDIBLE_SEED = 'cover-1';

describe('cover: ordinary talk is always safe (F08)', () => {
  it('greeting and every casual choice with every person, including the hidden antagonist, leave cover untouched', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    const everyone = [...r.people.candidates, ...r.people.officials].map((c) => c.npcId);
    expect(everyone).toContain(r.who('antagonist'));
    for (const id of everyone) {
      for (const choice of ['c_hello', 'c_line', 'c_place', 'c_bye']) {
        expect(r.engine.start(id, BASIC_DIALOGUE_ID, { resume: false }).ok).toBe(true);
        r.engine.choose(choice);
        if (r.engine.isActive) r.engine.cancel('user');
      }
      // The fixture's greeting is cover-safe too.
      r.engine.start(id, DEV_INVESTIGATION_DIALOGUE_ID, { resume: false });
      r.engine.choose('c_dev_greet');
      r.engine.cancel('user');
    }
    expect(r.cover.state).toBe('undetected');
    expect(r.cover.exposure).toBe(0);
    expect(r.reactions).toEqual([]);
    expect(r.runtime.scenarioState!.revision).toBe(0);
  });

  it('an innocent person, however unfriendly their personality, never moves cover or triggers a revision', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    const innocent = r.g.cast.filter((b) => b.slot !== 'antagonist').map((b) => b.npcId);
    const reserved = r.people.candidates.filter((c) => c.personalityId === 'reserved' || c.personalityId === 'direct').map((c) => c.npcId);
    for (const id of new Set([...innocent, ...reserved.filter((id) => id !== r.who('antagonist'))])) {
      r.ask(id, 'c_dev_plans');
      r.ask(id, 'c_dev_unusual');
    }
    expect(r.cover.exposure).toBe(0);
    expect(r.cover.state).toBe('undetected');
    expect(r.reactions).toEqual([]);
    expect(r.runtime.scenarioState!.revision).toBe(0);
  });

  it('the dialogue engine refuses a cover signal on a cover-safe intent, and the cover owner double-checks', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    const npcId = r.who('antagonist')!;
    const event = { type: 'cover_signal' as const, npcId, choiceId: 'c_hello', weight: 3, eventId: 'cover_signal:x:c_hello', atSeconds: 10, scenarioRevision: 0 };
    expect(r.cover.handleSignal(event, 'greeting')).toBeNull();
    expect(r.cover.exposure).toBe(0);
  });
});

describe('cover: a sensitive question to the hidden antagonist (F09)', () => {
  it('Medium: one sensitive question exposes the investigation, shows an abrupt exit, and applies exactly one revision', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    const antagonist = r.who('antagonist')!;
    const out = r.ask(antagonist, 'c_dev_plans');
    expect(out.line).toBe('dialogue.cover.withdraw.standard');
    expect(out.choices).toEqual([REACTION_LEAVE_CHOICE_ID]); // only a way out
    expect(r.ended.at(-1)).toBe('withdrew');
    expect(r.cover.state).toBe('exposed');
    expect(r.revisions).toEqual([{ ok: true, toVariantId: 'concern_near_close_revised' }]);
    expect(r.runtime.scenarioState).toMatchObject({ variantId: 'concern_near_close_revised', revision: 1, revisionCount: 1 });

    // Repeating cannot farm: the person now declines to talk (a safe acknowledgement), and a replayed event is ignored.
    const again = r.ask(antagonist, 'c_dev_plans');
    expect(again.started).toEqual({ ok: false, reason: 'deferred', deferKey: 'dialogue.cover.avoid' });
    expect(r.cover.handleSignal({ type: 'cover_signal', npcId: antagonist, choiceId: 'c_dev_plans', weight: 3, eventId: `cover_signal:${antagonist}:c_dev_plans`, atSeconds: 9999, scenarioRevision: 1 })).toBeNull();
    expect(r.revisions.length).toBe(1);
    expect(r.runtime.scenarioState!.revision).toBe(1);
  });

  it('an investigative question alone only raises a guarded answer; it never exposes, on any difficulty', () => {
    for (const level of ['easy', 'medium', 'hard'] as const) {
      const r = rig(CREDIBLE_SEED, 'concern_near_close', level);
      const out = r.ask(r.who('antagonist')!, 'c_dev_unusual');
      expect(out.line).toBe(`dialogue.cover.guarded.${DIFFICULTY_PROFILES[level].coverCueClarity}`);
      expect(r.cover.state).toBe('undetected');
      expect(r.cover.exposure).toBeLessThan(DEFAULT_COVER_POLICY.suspicionAt);
      expect(r.revisions).toEqual([]);
    }
  });

  it('difficulty sets cue clarity and cost: Easy needs two mistakes, Medium and Hard one sensitive question', () => {
    const easy = rig(CREDIBLE_SEED, 'concern_near_close', 'easy');
    const a = easy.who('antagonist')!;
    expect(easy.ask(a, 'c_dev_plans').line).toBe('dialogue.cover.guarded.clear');
    expect(easy.cover.state).toBe('suspicion_raised');
    expect(easy.ask(a, 'c_dev_unusual').line).toBe('dialogue.cover.withdraw.clear');
    expect(easy.cover.state).toBe('exposed');
    expect(easy.revisions.filter((x) => x.ok).length).toBe(1);

    const hard = rig(CREDIBLE_SEED, 'concern_near_close', 'hard');
    expect(hard.ask(hard.who('antagonist')!, 'c_dev_plans').line).toBe('dialogue.cover.withdraw.subtle');
    expect(hard.cover.state).toBe('exposed');
    expect(hard.revisions.filter((x) => x.ok).length).toBe(1);
  });

  it('suspicion fades slowly with hysteresis; exposure is permanent for the run', () => {
    const easy = rig(CREDIBLE_SEED, 'concern_near_close', 'easy');
    easy.ask(easy.who('antagonist')!, 'c_dev_plans'); // 60 on Easy: suspicion
    expect(easy.cover.state).toBe('suspicion_raised');
    easy.clock.seconds += 30 * 60; // -30
    easy.cover.update();
    expect(easy.cover.state).toBe('suspicion_raised'); // 30: below suspicionAt, still above clearBelow
    easy.clock.seconds += 20 * 60;
    easy.cover.update();
    expect(easy.cover.state).toBe('undetected');

    const med = rig(CREDIBLE_SEED, 'concern_near_close');
    med.ask(med.who('antagonist')!, 'c_dev_plans');
    med.clock.seconds += 300 * 60;
    med.cover.update();
    expect(med.cover.state).toBe('exposed');
  });
});

describe('scenario revision: durable facts, recovery and boundaries (F10)', () => {
  it('keeps what was seen, makes the old prediction stale, supersedes its objectives and offers a reachable recovery', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    r.learnAll();
    expect(r.status(OBJ_CORROBORATE)).toBe('resolved');
    expect(r.status(OBJ_PURPOSE)).toBe('resolved');
    expect(r.status(OBJ_REPORT)).toBe('available');

    r.clock.minutes = 11 * 60;
    r.clock.seconds = 9000;
    r.ask(r.who('antagonist')!, 'c_dev_plans');
    expect(r.runtime.scenarioState!.revision).toBe(1);
    const statuses = (claim: string) => r.runtime.evidence.recordsFor(claim).map((e) => e.status);
    expect(statuses(CLAIM_VISITORS)).toEqual(['corroborated', 'corroborated']); // observations untouched
    expect(statuses(VARIANT_TEMPLATES.concern_near_close.purposeClaim)).toEqual(['outdated', 'outdated']);
    expect(r.status(OBJ_HEAR)).toBe('resolved');
    expect(r.status(OBJ_PURPOSE)).toBe('resolved'); // a resolved objective is never taken back
    expect(r.status(OBJ_REPORT)).toBe('superseded');
    expect(r.status(OBJ_RECHECK)).toBe('available');
    expect(r.runtime.missions.cluesFor().map((c) => c.objectiveId)).toContain(OBJ_RECHECK);
    // A stale disclosure (what the confirmer held before the revision) is not recorded as fresh evidence.
    const staleConfirmer = r.runtime.evidence.records().length;
    expect(r.tell(r.who('witness_a')!, 'know_insider')).toBe(false);
    expect(r.runtime.evidence.records().length).toBe(staleConfirmer);
    // The stale claim can no longer be reported; the official says it no longer matches.
    expect(r.runtime.report(VARIANT_TEMPLATES.concern_near_close.purposeClaim, REPORT_ROLE)).toEqual({ ok: false, reason: 'outdated' });

    // Recovery: re-verify with the two people who heard the visitors directly, then report.
    expect(r.ask(r.who('insider')!, 'c_dev_changed').line).toBe('dev.inv.told');
    expect(r.status(OBJ_RECHECK)).toBe('resolved');
    expect(r.status(OBJ_REPORT_REVISED)).toBe('available');
    r.ask(r.who('confirmer')!, 'c_dev_changed');
    expect(r.runtime.evidence.claimStatus(CLAIM_PLANS_CHANGED)).toBe('corroborated');
    expect(r.runtime.report(CLAIM_PLANS_CHANGED, REPORT_ROLE)).toMatchObject({ ok: true, outcome: 'resolved' });
    expect(r.runtime.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');
  });

  it('no revision: careful play completes the original path and the recovery objectives never appear', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    r.learnAll();
    expect(r.runtime.report(VARIANT_TEMPLATES.concern_near_close.purposeClaim, REPORT_ROLE)).toMatchObject({ ok: true, outcome: 'resolved' });
    expect(r.runtime.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');
    // Past the recovery report's deadline, the never-opened recovery objectives stay dormant, not expired.
    r.clock.minutes = 14 * 60 + 29;
    r.runtime.update();
    expect(r.status(OBJ_RECHECK)).toBe('locked');
    expect(r.status(OBJ_REPORT_REVISED)).toBe('locked');
    expect(r.runtime.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');
    expect(r.runtime.journal({ showOutdated: false }).objectives.map((o) => o.objectiveId)).not.toContain(OBJ_RECHECK);
  });

  it('late boundary: exposure after the latest revision minute changes nothing; at the minute it still applies', () => {
    const latest = VARIANT_TEMPLATES.concern_near_close.revision!.latestAtMinutes;
    const late = rig(CREDIBLE_SEED, 'concern_near_close');
    late.clock.minutes = latest + 1;
    expect(late.ask(late.who('antagonist')!, 'c_dev_plans').line).toBe('dialogue.cover.withdraw.standard'); // still a reaction
    expect(late.revisions).toEqual([{ ok: false, reason: 'too_late' }]);
    expect(late.runtime.scenarioState!.revision).toBe(0);
    expect(late.status(OBJ_REPORT)).not.toBe('superseded');

    const edge = rig(CREDIBLE_SEED, 'concern_near_close');
    edge.clock.minutes = latest;
    edge.ask(edge.who('antagonist')!, 'c_dev_plans');
    expect(edge.revisions).toEqual([{ ok: true, toVariantId: 'concern_near_close_revised' }]);
  });

  it('no revision once the original report has reached an official, and none in the benign variant', () => {
    const r = rig(CREDIBLE_SEED, 'concern_midday');
    r.learnAll();
    r.runtime.report(VARIANT_TEMPLATES.concern_midday.purposeClaim, REPORT_ROLE);
    r.ask(r.who('antagonist')!, 'c_dev_plans');
    expect(r.revisions).toEqual([{ ok: false, reason: 'already_reported' }]);
    expect(r.runtime.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');

    const b = rig(CREDIBLE_SEED, 'benign_meeting');
    expect(b.g.revision).toBeNull();
    for (const c of b.people.candidates) b.ask(c.npcId, 'c_dev_plans');
    expect(b.cover.exposure).toBe(0);
    expect(b.session.requestRevision(10 * 60, 5000)).toEqual({ ok: false, reason: 'no_revision' });
  });

  it('Hard shows the revision only after a discovered contradiction; Easy/Medium at once', () => {
    const hard = rig(CREDIBLE_SEED, 'concern_near_close', 'hard');
    hard.tell(hard.who('insider')!, 'know_insider');
    hard.ask(hard.who('antagonist')!, 'c_dev_plans');
    expect(hard.runtime.scenarioState!.revision).toBe(1);
    expect(hard.runtime.revisionVisible('on_contradiction')).toBe(false);
    const before = hard.runtime.journal({ showOutdated: false });
    expect(before.evidence.map((e) => e.status)).toEqual(['unverified']); // not shown as outdated yet
    expect(before.objectives.find((o) => o.objectiveId === OBJ_PURPOSE)?.status).not.toBe('superseded');
    expect(before.objectives.map((o) => o.objectiveId)).not.toContain(OBJ_RECHECK);
    expect(before.clues.map((c) => c.objectiveId)).not.toContain(OBJ_RECHECK);
    // Discovering what changed contradicts the stale account: now the player has grounds to see it.
    hard.ask(hard.who('confirmer')!, 'c_dev_changed');
    expect(hard.runtime.revisionVisible('on_contradiction')).toBe(true);
    const after = hard.runtime.journal({ showOutdated: true });
    expect(after.evidence.some((e) => e.status === 'outdated')).toBe(true);
    expect(after.objectives.map((o) => o.objectiveId)).toContain(OBJ_RECHECK);

    // An official refusing the stale report is the other way to find out.
    const hard2 = rig(CREDIBLE_SEED, 'concern_near_close', 'hard');
    hard2.tell(hard2.who('insider')!, 'know_insider');
    hard2.ask(hard2.who('antagonist')!, 'c_dev_plans');
    expect(hard2.runtime.report(VARIANT_TEMPLATES.concern_near_close.purposeClaim, REPORT_ROLE)).toEqual({ ok: false, reason: 'outdated' });
    expect(hard2.runtime.revisionVisible('on_contradiction')).toBe(true);

    const med = rig(CREDIBLE_SEED, 'concern_near_close', 'medium');
    expect(med.runtime.revisionVisible('immediate')).toBe(false);
    med.ask(med.who('antagonist')!, 'c_dev_plans');
    expect(med.runtime.revisionVisible('immediate')).toBe(true);
  });
});

describe('cover and revision persistence (save/resume, reset)', () => {
  it('save after a revision and resume: same revision, same cover, no repeat penalty, no second revision', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    r.learnAll();
    r.ask(r.who('antagonist')!, 'c_dev_plans');
    r.ask(r.who('insider')!, 'c_dev_changed');
    const persisted = { ...r.session.persisted()!, cover: r.cover.snapshot() };
    expect(persisted.variantId).toBe('concern_near_close'); // the starting template, never the revised id
    expect(persisted.snapshot!.scenario.variantId).toBe('concern_near_close_revised');

    // Through the real checkpoint store (sanitised and versioned).
    const storage = new MemoryStorage();
    const store = new CheckpointStore({ storage });
    store.setInvestigationProvider(() => persisted);
    store.save({ act: 'act2_polling', phase: 'observe_polling', isAccredited: true, hasBallot: false, hasSelectedVote: false, hasVoted: true, spawnId: 'player_spawn' });
    const saved = new CheckpointStore({ storage }).state!.investigation!;
    expect(saved.cover).toEqual(persisted.cover);

    const resumed = rig(CREDIBLE_SEED, undefined, 'medium', saved);
    expect(resumed.runtime.scenarioState).toMatchObject({ variantId: 'concern_near_close_revised', revision: 1, revisionCount: 1 });
    expect(resumed.cover.state).toBe('exposed');
    expect(resumed.cover.hasWithdrawn(r.who('antagonist')!)).toBe(true);
    expect(resumed.status(OBJ_REPORT)).toBe('superseded');
    expect(resumed.status(OBJ_RECHECK)).toBe('resolved');
    expect(resumed.runtime.evidence.records().map((e) => e.status)).toEqual(r.runtime.evidence.records().map((e) => e.status));
    // The processed signal stays processed and the cap holds.
    const replay = { type: 'cover_signal' as const, npcId: r.who('antagonist')!, choiceId: 'c_dev_plans', weight: 3, eventId: `cover_signal:${r.who('antagonist')}:c_dev_plans`, atSeconds: 1, scenarioRevision: 1 };
    expect(resumed.cover.handleSignal(replay, 'sensitive_disclosure')).toBeNull();
    expect(resumed.session.requestRevision(10 * 60, 9999)).toEqual({ ok: false, reason: 'revision_cap' });
  });

  it('malformed cover data is dropped on load; a reset starts clean', () => {
    const r = rig(CREDIBLE_SEED, 'concern_near_close');
    r.ask(r.who('antagonist')!, 'c_dev_plans');
    expect(r.cover.restore({ version: 1, exposure: 'lots' })).toBe(false);
    expect(r.cover.state).toBe('undetected');
    r.cover.reset();
    r.session.begin(CREDIBLE_SEED, 'concern_near_close');
    r.session.activate();
    expect(r.runtime.scenarioState!.revision).toBe(0);
    expect(r.cover.hasWithdrawn(r.who('antagonist')!)).toBe(false);
  });
});

describe('seeded sweep: every credible seed can revise and recover (late boundary included)', () => {
  it('for 100 seeds, a revision at the latest allowed minute still leaves a completable recovery', () => {
    let credible = 0;
    for (let i = 0; i < 100; i++) {
      const seed = `rev-sweep-${i}`;
      const r = rig(seed);
      if (!r.g.revision) {
        expect(r.g.threat).toBe('benign');
        continue;
      }
      credible++;
      r.tell(r.who('witness_a')!, 'know_witness_a');
      const b = r.g.cast.find((x) => x.slot === 'witness_c') ?? r.g.cast.find((x) => x.slot === 'witness_b')!;
      r.tell(b.npcId, b.knowledgeIds[0]!);
      r.clock.minutes = r.g.revision.latestAtMinutes;
      r.clock.seconds = (r.clock.minutes - TIMING.clockStartMinutes) * 60;
      expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds)).toMatchObject({ ok: true });
      r.tell(r.who('insider')!, 'know_insider_r1');
      r.tell(r.who('confirmer')!, 'know_confirmer_r1');
      expect(r.runtime.report(CLAIM_PLANS_CHANGED, REPORT_ROLE), seed).toMatchObject({ ok: true, outcome: 'resolved' });
      expect(r.runtime.missions.missionStatus(SCENARIO_MISSION_ID), seed).toBe('complete');
    }
    expect(credible).toBeGreaterThan(50);
  });
});

describe('dev investigative fixture', () => {
  it('has English and Pidgin text for every line and choice, kept out of the shipped translation table', () => {
    const keys = DEV_INVESTIGATION_DIALOGUE.nodes.flatMap((n) => [n.lineKey, ...n.choices.map((c) => c.textKey)]);
    for (const k of keys) {
      const shipped = k in TRANSLATIONS.en && k in TRANSLATIONS.pcm;
      const dev = k in DEV_INVESTIGATION_TEXT.en && k in DEV_INVESTIGATION_TEXT.pcm;
      expect(shipped || dev, k).toBe(true);
      if (k.startsWith('dev.')) expect(k in TRANSLATIONS.en, k).toBe(false);
    }
  });
});
