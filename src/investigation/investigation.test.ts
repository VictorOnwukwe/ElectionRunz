import { describe, expect, it } from 'vitest';
import { DIALOGUE_EXIT, type EvidenceRecord, type InvestigationContent, type ObjectiveStatus, type ScenarioState } from './contracts';
import { EXAMPLE_INVESTIGATION } from './fixtures/exampleInvestigation';
import { applyScenarioRevision, EventDeduper, independentSourceCount, resolveSources } from './investigationRules';
import { projectJournal } from './journal';
import { RNG_STREAMS, RunRng } from './rng';
import { validateInvestigationContent, type ValidationCode } from './validateInvestigation';

/** Deep, mutable copy of the fixture for breaking one thing per test. */
type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? Mutable<U>[] : T[K] extends object ? Mutable<T[K]> : T[K] };
const fixture = (): Mutable<InvestigationContent> => structuredClone(EXAMPLE_INVESTIGATION) as Mutable<InvestigationContent>;
const codes = (c: InvestigationContent): ValidationCode[] => validateInvestigationContent(c).map((i) => i.code);

describe('validateInvestigationContent', () => {
  it('accepts the example fixture', () => {
    expect(validateInvestigationContent(EXAMPLE_INVESTIGATION)).toEqual([]);
  });

  it('catches missing, malformed and duplicate ids', () => {
    const c = fixture();
    c.npcs[0]!.id = '';
    c.claims.push({ ...c.claims[0]! });
    expect(codes(c)).toEqual(expect.arrayContaining(['bad_id', 'duplicate_id']));
  });

  it('catches dangling references from knowledge, variants and objectives', () => {
    const c = fixture();
    c.knowledge[0]!.claimId = 'claim_nope';
    c.variants[0]!.assignments[0]!.knowledgeIds.push('know_nope');
    c.missions[0]!.objectives[1]!.prerequisites.push('obj_nope');
    const issues = validateInvestigationContent(c).filter((i) => i.code === 'missing_ref');
    expect(issues.map((i) => i.message).join('\n')).toMatch(/claim_nope[\s\S]*know_nope[\s\S]*obj_nope/);
  });

  it('catches an impossible prerequisite cycle', () => {
    const c = fixture();
    c.missions[0]!.objectives[0]!.prerequisites.push('obj_report_close_concern');
    const cycle = validateInvestigationContent(c).find((i) => i.code === 'prerequisite_cycle');
    expect(cycle?.message).toContain('obj_hear_concern');
  });

  it('catches dangling dialogue references, bad entry and dead ends', () => {
    const c = fixture();
    const g = c.dialogues[0]!;
    g.nodes[0]!.choices[0]!.next = 'n_missing';
    g.nodes[3]!.choices[0]!.next = 'n_firsthand'; // loops on itself with no exit
    const c2 = fixture();
    c2.dialogues[1]!.entryNodeId = 'n_nowhere';
    expect(codes(c)).toEqual(expect.arrayContaining(['missing_ref', 'dialogue_no_exit_path']));
    expect(codes(c2)).toContain('dialogue_bad_entry');
  });

  it('catches unreachable nodes, empty nodes, too many choices and all-conditional nodes', () => {
    const c = fixture();
    const g = c.dialogues[0]!;
    g.nodes.push({ id: 'n_orphan', lineKey: 'k', choices: [{ id: 'c_x', intent: 'greeting', textKey: 'k', next: DIALOGUE_EXIT }] });
    g.nodes.push({ id: 'n_empty', lineKey: 'k', choices: [] });
    const many = g.nodes[0]!.choices;
    many.push({ ...many[0]!, id: 'c_extra1' }, { ...many[0]!, id: 'c_extra2' });
    g.nodes[2]!.choices = [g.nodes[2]!.choices[0]!]; // only the conditional "firsthand" choice remains
    expect(codes(c)).toEqual(
      expect.arrayContaining(['dialogue_unreachable_node', 'dialogue_no_choices', 'dialogue_too_many_choices', 'dialogue_no_unconditional_choice']),
    );
  });

  it('rejects a cover effect on a greeting, small talk or general question', () => {
    const c = fixture();
    c.dialogues[1]!.nodes[0]!.choices[0]!.effects = [{ kind: 'cover_signal', weight: 1 }];
    expect(codes(c)).toEqual(['cover_unsafe_intent']);
  });

  it('rejects an essential objective that expires on a single source', () => {
    const c = fixture();
    c.variants[0]!.assignments = c.variants[0]!.assignments.filter((a) => a.npcId !== 'npc_resident_01');
    expect(codes(c)).toContain('single_source_essential');
  });

  it('rejects a revision without recovery, chained revisions and missing fallbacks', () => {
    const c = fixture();
    c.variants[1]!.opens = [];
    c.variants.push({ ...c.variants[1]!, id: 'variant_chained', revisionOf: 'variant_concern_midday', supersedes: [], opens: [] });
    c.missions[0]!.objectives[2]!.onSourceUnavailable = 'fallback';
    expect(codes(c)).toEqual(expect.arrayContaining(['revision_without_recovery', 'variant_bad_revision', 'missing_fallback']));
  });

  it('checks text keys when a lookup is supplied', () => {
    const issues = validateInvestigationContent(EXAMPLE_INVESTIGATION, { hasTextKey: (k) => k !== 'inv.dlg.common.bye' });
    expect(issues.length).toBeGreaterThan(0);
    expect(issues.every((i) => i.code === 'missing_text_key')).toBe(true);
  });
});

const record = (over: Partial<EvidenceRecord> & Pick<EvidenceRecord, 'id' | 'claimId' | 'knowledgeId' | 'sourceNpcId' | 'independenceGroupId'>): EvidenceRecord => ({
  access: 'firsthand',
  acquiredAtSeconds: 100,
  applicableRevision: null,
  status: 'unverified',
  ...over,
});

const vendorSaw = record({ id: 'ev_1', claimId: 'claim_visitors_asked_closing', knowledgeId: 'know_vendor_saw_visitors', sourceNpcId: 'npc_vendor_01', independenceGroupId: 'grp_vendor_stall' });
const voterHeard = record({ id: 'ev_2', claimId: 'claim_visitors_asked_closing', knowledgeId: 'know_voter_heard_visitors', sourceNpcId: 'npc_voter_03', independenceGroupId: 'grp_vendor_stall', access: 'hearsay' });
const residentSaw = record({ id: 'ev_3', claimId: 'claim_visitors_asked_closing', knowledgeId: 'know_resident_saw_visitors', sourceNpcId: 'npc_resident_01', independenceGroupId: 'grp_resident_street' });
const observerClose = record({ id: 'ev_4', claimId: 'claim_disruption_near_close', knowledgeId: 'know_observer_overheard_close', sourceNpcId: 'npc_observer_01', independenceGroupId: 'grp_observer', access: 'hearsay', applicableRevision: 0 });

describe('corroboration', () => {
  it('counts independence groups of firsthand sources only', () => {
    expect(independentSourceCount([vendorSaw, vendorSaw, voterHeard], 'claim_visitors_asked_closing')).toBe(1);
    expect(independentSourceCount([vendorSaw, voterHeard, residentSaw], 'claim_visitors_asked_closing')).toBe(2);
    expect(independentSourceCount([observerClose], 'claim_disruption_near_close')).toBe(0);
  });
});

describe('scenario revision', () => {
  const start: ScenarioState = { seed: 'seed-a', variantId: 'variant_concern_near_close', revision: 0, revisionCount: 0, lastRevisionAtSeconds: null };
  const objectives: Record<string, ObjectiveStatus> = {
    obj_hear_concern: 'resolved',
    obj_corroborate_visitors: 'active',
    obj_learn_window: 'resolved',
    obj_report_close_concern: 'available',
    obj_reverify_window: 'locked',
    obj_report_revised_concern: 'locked',
  };
  const input = { content: EXAMPLE_INVESTIGATION, scenario: start, evidence: [vendorSaw, observerClose], objectives, toVariantId: 'variant_concern_midday', atSeconds: 5000 };

  it('preserves observations, outdates predictions, supersedes and opens objectives, with one scenario event', () => {
    const r = applyScenarioRevision(input);
    if (!r.ok) throw new Error(r.reason);
    expect(r.scenario).toMatchObject({ variantId: 'variant_concern_midday', revision: 1, revisionCount: 1, lastRevisionAtSeconds: 5000 });
    expect(r.evidence.find((e) => e.id === 'ev_1')).toBe(vendorSaw);
    expect(r.evidence.find((e) => e.id === 'ev_4')?.status).toBe('outdated');
    expect(r.objectives).toMatchObject({ obj_report_close_concern: 'superseded', obj_reverify_window: 'available', obj_hear_concern: 'resolved' });
    expect(r.events.filter((e) => e.type === 'scenario_revised')).toHaveLength(1);
    // Inputs untouched: the caller commits all of it or none of it.
    expect(objectives.obj_report_close_concern).toBe('available');
    expect(observerClose.status).toBe('unverified');
  });

  it('never supersedes an objective that is already resolved', () => {
    const r = applyScenarioRevision({ ...input, objectives: { ...objectives, obj_report_close_concern: 'resolved' } });
    expect(r.ok && r.objectives.obj_report_close_concern).toBe('resolved');
  });

  it('refuses a second revision, a wrong parent, a cooldown breach and an unknown variant', () => {
    const first = applyScenarioRevision(input);
    if (!first.ok) throw new Error(first.reason);
    expect(applyScenarioRevision({ ...input, scenario: first.scenario })).toEqual({ ok: false, reason: 'not_a_revision_of_current' });
    expect(applyScenarioRevision({ ...input, scenario: { ...start, revisionCount: 1 } })).toEqual({ ok: false, reason: 'revision_cap' });
    expect(
      applyScenarioRevision({ ...input, scenario: { ...start, lastRevisionAtSeconds: 4900 }, policy: { maxRevisions: 2, cooldownSeconds: 600 } }),
    ).toEqual({ ok: false, reason: 'cooldown' });
    expect(applyScenarioRevision({ ...input, toVariantId: 'variant_benign_meeting' })).toEqual({ ok: false, reason: 'not_a_revision_of_current' });
    expect(applyScenarioRevision({ ...input, toVariantId: 'nope' })).toEqual({ ok: false, reason: 'unknown_variant' });
  });

  it('refuses to strand an essential objective when the recovery objective cannot open', () => {
    const r = applyScenarioRevision({ ...input, objectives: { ...objectives, obj_reverify_window: 'expired' } });
    expect(r).toEqual({ ok: false, reason: 'no_recovery' });
  });
});

describe('witness availability', () => {
  const variant = EXAMPLE_INVESTIGATION.variants[0]!;
  const hear = EXAMPLE_INVESTIGATION.missions[0]!.objectives[0]!;
  const learn = EXAMPLE_INVESTIGATION.missions[0]!.objectives[2]!;

  it('offers an independent alternative when the first witness is gone', () => {
    const r = resolveSources(hear, variant, EXAMPLE_INVESTIGATION, (id) => (id === 'npc_vendor_01' ? 'gone' : 'available'), []);
    expect(r).toEqual({
      kind: 'sources',
      options: [
        { npcId: 'npc_resident_01', knowledgeId: 'know_resident_saw_visitors', independent: true },
        { npcId: 'npc_voter_03', knowledgeId: 'know_voter_heard_visitors', independent: false },
      ],
    });
  });

  it('marks an echo of evidence already held as not independent', () => {
    const r = resolveSources(hear, variant, EXAMPLE_INVESTIGATION, () => 'available', [vendorSaw]);
    expect(r.kind === 'sources' && r.options.every((o) => o.npcId !== 'npc_vendor_01')).toBe(true);
    expect(r.kind === 'sources' && r.options.find((o) => o.npcId === 'npc_resident_01')?.independent).toBe(true);
  });

  it('hearing the echo first never makes its firsthand origin "not independent" (regression, Prompt 42)', () => {
    const r = resolveSources(hear, variant, EXAMPLE_INVESTIGATION, () => 'available', [voterHeard]);
    expect(r.kind === 'sources' && r.options.find((o) => o.npcId === 'npc_vendor_01')?.independent).toBe(true);
  });

  it('falls back to the authored unavailable outcome when nobody is left', () => {
    const r = resolveSources(learn, variant, EXAMPLE_INVESTIGATION, (id) => (id === 'npc_observer_01' ? 'gone' : 'away'), []);
    expect(r).toEqual({ kind: 'unavailable', outcome: 'partial' });
  });
});

describe('journal projection', () => {
  it('shows discovered facts only, with no hidden truth', () => {
    const view = projectJournal(
      EXAMPLE_INVESTIGATION,
      { obj_hear_concern: 'resolved', obj_reverify_window: 'locked' },
      [vendorSaw, { ...observerClose, status: 'outdated' }],
      { showOutdated: false },
    );
    expect(view.objectives.map((o) => o.objectiveId)).toEqual(['obj_hear_concern']);
    expect(view.evidence.map((e) => e.status)).toEqual(['unverified', 'unverified']);
    const json = JSON.stringify(view);
    for (const hidden of ['allegiance', 'fictional_antagonist', 'variant', 'truth', 'revision', 'cover', 'npc_voter_07']) {
      expect(json).not.toContain(hidden);
    }
    expect(projectJournal(EXAMPLE_INVESTIGATION, {}, [{ ...observerClose, status: 'outdated' }], { showOutdated: true }).evidence[0]!.status).toBe('outdated');
  });
});

describe('RunRng', () => {
  it('reproduces sequences from the same seed and keeps streams independent', () => {
    const a = new RunRng('seed-a');
    const b = new RunRng('seed-a');
    b.stream('dialogue_variation').next(); // unrelated consumption
    b.stream('dialogue_variation').next();
    const seqA = [0, 1, 2, 3].map(() => a.stream('npc_assignment').next());
    const seqB = [0, 1, 2, 3].map(() => b.stream('npc_assignment').next());
    expect(seqB).toEqual(seqA);
    expect(new RunRng('seed-b').stream('npc_assignment').next()).not.toBe(seqA[0]);
    for (const v of seqA) expect(v >= 0 && v < 1).toBe(true);
  });

  it('round-trips through a snapshot without rerolling', () => {
    const rng = new RunRng('seed-c');
    rng.stream('scenario_variant').next();
    const snap = JSON.parse(JSON.stringify(rng.snapshot()));
    const expected = rng.stream('scenario_variant').next();
    const restored = RunRng.restore('seed-c', { ...snap, bogus: 'x' });
    expect(restored.stream('scenario_variant').next()).toBe(expected);
    expect(RNG_STREAMS).toContain('scenario_variant');
  });

  it('pick and int stay in range', () => {
    const s = new RunRng('seed-d').stream('director');
    for (let i = 0; i < 200; i++) {
      expect(['a', 'b', 'c']).toContain(s.pick(['a', 'b', 'c']));
      const n = s.int(5);
      expect(n >= 0 && n < 5 && Number.isInteger(n)).toBe(true);
    }
    expect(() => s.int(0)).toThrow();
  });
});

describe('EventDeduper', () => {
  it('accepts each event id once and restores from saved ids', () => {
    const d = new EventDeduper();
    expect(d.accept('knowledge_disclosed:npc_vendor_01:know_vendor_saw_visitors')).toBe(true);
    expect(d.accept('knowledge_disclosed:npc_vendor_01:know_vendor_saw_visitors')).toBe(false);
    const restored = new EventDeduper(d.ids());
    expect(restored.accept('knowledge_disclosed:npc_vendor_01:know_vendor_saw_visitors')).toBe(false);
  });
});
