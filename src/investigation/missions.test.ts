import { describe, expect, it } from 'vitest';
import type { EvidenceRecord, InvestigationContent, InvestigationDomainEvent, NpcAvailability, ScenarioState } from './contracts';
import { EXAMPLE_INVESTIGATION } from './fixtures/exampleInvestigation';
import { applyScenarioRevision } from './investigationRules';
import { InvestigationRuntime } from './InvestigationRuntime';
import { validateInvestigationContent, type ValidationCode } from './validateInvestigation';

type Mutable<T> = { -readonly [K in keyof T]: T[K] extends readonly (infer U)[] ? Mutable<U>[] : T[K] extends object ? Mutable<T[K]> : T[K] };
const fixture = (): Mutable<InvestigationContent> => structuredClone(EXAMPLE_INVESTIGATION) as Mutable<InvestigationContent>;

const START: ScenarioState = { seed: 's1', variantId: 'variant_concern_near_close', revision: 0, revisionCount: 0, lastRevisionAtSeconds: null };

function rig(content: InvestigationContent = EXAMPLE_INVESTIGATION, scenario: ScenarioState | null = START) {
  const w = { minutes: 9 * 60, seconds: 0, availability: {} as Record<string, NpcAvailability> };
  const rt = new InvestigationRuntime({ clockMinutes: () => w.minutes, availability: (id) => w.availability[id] ?? 'available' }, () => w.seconds);
  rt.load(content, scenario);
  const objectiveEvents: string[] = [];
  const missionEvents: string[] = [];
  rt.missions.events.on('objectiveChanged', (e) => objectiveEvents.push(`${e.event.objectiveId}:${e.event.to}`));
  rt.missions.events.on('missionChanged', (e) => missionEvents.push(`${e.missionId}:${e.to}`));
  let n = 0;
  /** What the dialogue engine would emit when an NPC discloses knowledge. */
  const tell = (npcId: string, knowledgeId: string) => {
    const e: InvestigationDomainEvent = { type: 'knowledge_disclosed', npcId, knowledgeId, eventId: `knowledge_disclosed:${npcId}:${knowledgeId}`, atSeconds: ++n, scenarioRevision: rt.scenarioState?.revision ?? 0 };
    return rt.handleDialogueDomain(e);
  };
  return { w, rt, tell, objectiveEvents, missionEvents };
}
const status = (r: ReturnType<typeof rig>, id: string) => r.rt.missions.statusOf(id);

describe('mission graph: the fixture chain discover -> identify -> converse -> partial claim -> corroborate -> coordinate', () => {
  it('opens only the first objective and shows only its clue (no hidden roles or names)', () => {
    const r = rig();
    expect(status(r, 'obj_hear_concern')).toBe('available');
    expect(status(r, 'obj_corroborate_visitors')).toBe('locked');
    const j = r.rt.journal({ showOutdated: true });
    expect(j.clues).toEqual([{ clueId: 'clue_stall_near_gate', objectiveId: 'obj_hear_concern', textKey: 'inv.clue.stall_near_gate' }]);
    expect(j.objectives.map((o) => o.objectiveId)).toEqual(['obj_hear_concern']);
    expect(j.missions).toEqual([expect.objectContaining({ missionId: 'mission_uncertain_concern', kind: 'primary', status: 'in_progress' })]);
  });

  it('walks the whole chain; hearsay leads but never corroborates; the report is honest about uncertainty', () => {
    const r = rig();
    expect(r.tell('npc_vendor_01', 'know_vendor_saw_visitors')).toBe(true); // firsthand, partial claim
    expect(status(r, 'obj_hear_concern')).toBe('resolved');
    expect(status(r, 'obj_corroborate_visitors')).toBe('active'); // already holds related evidence
    expect(r.rt.evidence.claimStatus('claim_visitors_asked_closing')).toBe('unverified');
    expect(r.rt.journal({ showOutdated: true }).clues.map((c) => c.clueId)).toEqual(expect.arrayContaining(['clue_street_neighbour', 'clue_observer_badge']));

    // The vendor's customer repeats it: same independence group, hearsay. Still one source.
    r.tell('npc_voter_03', 'know_voter_heard_visitors');
    expect(r.rt.evidence.independentSources('claim_visitors_asked_closing')).toBe(1);
    expect(status(r, 'obj_corroborate_visitors')).toBe('active');

    r.tell('npc_resident_01', 'know_resident_saw_visitors'); // genuinely independent
    expect(r.rt.evidence.claimStatus('claim_visitors_asked_closing')).toBe('corroborated');
    expect(status(r, 'obj_corroborate_visitors')).toBe('resolved');

    r.tell('npc_observer_01', 'know_observer_overheard_close'); // a lead about the window (hearsay)
    expect(status(r, 'obj_learn_window')).toBe('resolved');
    expect(status(r, 'obj_report_close_concern')).toBe('available');

    // Only hearsay backs the window claim: reporting it records uncertainty and does not resolve.
    expect(r.rt.report('claim_disruption_near_close', 'presiding_official')).toEqual({ ok: true, outcome: 'unverified_reported', objectiveId: 'obj_report_close_concern' });
    expect(status(r, 'obj_report_close_concern')).toBe('active');
    r.w.minutes = 14 * 60; // the window closes: honest, unverified report ends partial, not expired
    r.rt.update();
    expect(status(r, 'obj_report_close_concern')).toBe('partial');
    expect(r.rt.missions.missionStatus('mission_uncertain_concern')).toBe('partial'); // recovery objectives never opened
  });

  it('a corroborated claim reported to the right role resolves; a wrong role or no evidence does not', () => {
    const r = rig();
    expect(r.rt.report('claim_visitors_asked_closing', 'presiding_official')).toEqual({ ok: false, reason: 'no_objective' });
    const c = fixture();
    c.missions[0]!.objectives.push({
      id: 'obj_report_visitors', textKey: 'inv.obj.report_visitors', requirement: { kind: 'report_claim', claimId: 'claim_visitors_asked_closing', toRoleId: 'presiding_official' },
      prerequisites: ['obj_corroborate_visitors'], essential: false, onSourceUnavailable: 'partial',
    });
    const r2 = rig(c);
    r2.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r2.tell('npc_resident_01', 'know_resident_saw_visitors');
    expect(r2.rt.report('claim_visitors_asked_closing', 'vendor')).toEqual({ ok: false, reason: 'no_objective' });
    expect(r2.rt.report('claim_visitors_asked_closing', 'presiding_official')).toMatchObject({ ok: true, outcome: 'resolved' });
    expect(status(r2, 'obj_report_visitors')).toBe('resolved');
    // Nothing to report with no evidence.
    const r3 = rig(c);
    r3.rt.missions.requestActive('obj_hear_concern');
    expect(r3.rt.report('claim_visitors_asked_closing', 'presiding_official')).toEqual({ ok: false, reason: 'no_objective' });
  });

  it('does not require collecting every clue: essential objectives alone complete a mission', () => {
    const c = fixture();
    c.missions[0]!.objectives = c.missions[0]!.objectives.filter((o) => ['obj_hear_concern', 'obj_corroborate_visitors', 'obj_learn_window'].includes(o.id));
    c.missions[0]!.objectives[2]!.essential = false;
    c.variants.forEach((v) => { delete (v as { supersedes?: unknown }).supersedes; delete (v as { opens?: unknown }).opens; });
    c.clues = c.clues!.filter((k) => k.objectiveId !== 'obj_reverify_window');
    const r = rig(c);
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.tell('npc_resident_01', 'know_resident_saw_visitors');
    expect(r.rt.missions.missionStatus('mission_uncertain_concern')).toBe('complete'); // the window lead was never followed
    expect(status(r, 'obj_learn_window')).not.toBe('resolved');
  });

  it('each objective change and mission change is announced once', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.rt.update();
    r.rt.update();
    expect(r.objectiveEvents.filter((e) => e === 'obj_hear_concern:resolved')).toHaveLength(1);
    expect(r.missionEvents).toEqual([]); // already in progress from the start; no repeat announcement
  });
});

describe('evidence: provenance, repeats, conflicts', () => {
  it('rejects repeat evidence: the same person telling the same thing, or a replayed event, adds nothing', () => {
    const r = rig();
    expect(r.tell('npc_vendor_01', 'know_vendor_saw_visitors')).toBe(true);
    expect(r.tell('npc_vendor_01', 'know_vendor_saw_visitors')).toBe(false);
    expect(r.rt.evidence.records()).toHaveLength(1);
    expect(r.rt.evidence.record('npc_vendor_01', 'know_vendor_saw_visitors', 99)).toBeNull();
    expect(r.rt.evidence.record('npc_vendor_01', 'know_unknown', 99)).toBeNull();
    // A different person from the same group (the vendor's customer) still does not corroborate.
    r.tell('npc_voter_03', 'know_voter_heard_visitors');
    expect(r.rt.evidence.claimStatus('claim_visitors_asked_closing')).toBe('unverified');
  });

  it('records provenance without trust or truth: no input for either', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    expect(r.rt.evidence.records()[0]).toEqual({
      id: expect.stringMatching(/^ev_[0-9a-z]+$/), claimId: 'claim_visitors_asked_closing', knowledgeId: 'know_vendor_saw_visitors', sourceNpcId: 'npc_vendor_01',
      independenceGroupId: 'grp_vendor_stall', access: 'firsthand', acquiredAtSeconds: 1, applicableRevision: null, status: 'unverified',
    });
  });

  it('shows conflicting accounts as disputed, and disproven sticks', () => {
    const r = rig();
    r.tell('npc_observer_01', 'know_observer_overheard_close'); // window near close
    // Window midday: contradicts. The resident holds this only in another variant, so dialogue could not disclose it
    // here (Prompt 43 guard); record it straight into the evidence owner to set up the conflict.
    r.rt.evidence.record('npc_resident_01', 'know_resident_overheard_midday', 0);
    expect(r.rt.evidence.claimStatus('claim_disruption_near_close')).toBe('disputed');
    expect(r.rt.evidence.claimStatus('claim_disruption_midday')).toBe('disputed');
    const j = r.rt.journal({ showOutdated: true });
    const disputed = j.evidence.filter((e) => e.status === 'disputed');
    expect(disputed).toHaveLength(2);
    expect(disputed.every((e) => e.conflictingTextKeys.length === 1)).toBe(true);
    r.rt.evidence.disprove('claim_disruption_midday', 5); // an official confirmed otherwise
    expect(r.rt.evidence.claimStatus('claim_disruption_midday')).toBe('disproven');
    expect(r.rt.evidence.claimStatus('claim_disruption_near_close')).toBe('unverified'); // no longer contested
    expect(r.rt.evidence.isAtLeast('claim_disruption_midday', 'unverified')).toBe(false);
  });

  it('unknown is the absence of a record', () => {
    const r = rig();
    expect(r.rt.evidence.claimStatus('claim_visitors_asked_closing')).toBe('unknown');
    expect(r.rt.evidence.isAtLeast('claim_visitors_asked_closing', 'unverified')).toBe(false);
  });

  it('only dialogue disclosure becomes evidence; cover signals and unrelated events do not', () => {
    const r = rig();
    const cover: InvestigationDomainEvent = { type: 'cover_signal', npcId: 'npc_voter_07', choiceId: 'c_x', weight: 1, eventId: 'cover_signal:npc_voter_07:c_x', atSeconds: 1, scenarioRevision: 0 };
    expect(r.rt.handleDialogueDomain(cover)).toBe(false);
    expect(r.rt.evidence.records()).toHaveLength(0);
  });
});

describe('mission graph: time, availability and graceful failure', () => {
  it('expires an objective whose window closes, and ends dependents that can no longer unlock', () => {
    const r = rig();
    r.w.minutes = 14 * 60;
    r.rt.update();
    expect(status(r, 'obj_report_close_concern')).toBe('expired'); // never became available, window closed
    const c = fixture();
    c.missions[0]!.objectives[0]!.window = { closesAtMinutes: 10 * 60 };
    const r2 = rig(c);
    r2.w.minutes = 10 * 60;
    r2.rt.update();
    expect(status(r2, 'obj_hear_concern')).toBe('expired');
    expect(status(r2, 'obj_corroborate_visitors')).toBe('expired'); // blocked by a dead prerequisite
    expect(r2.rt.missions.missionStatus('mission_uncertain_concern')).toBe('failed'); // terminal: no soft lock
  });

  it('opens its window only when the clock reaches it', () => {
    const c = fixture();
    c.missions[0]!.objectives[0]!.window = { opensAtMinutes: 11 * 60 };
    const r = rig(c);
    expect(status(r, 'obj_hear_concern')).toBe('locked');
    r.w.minutes = 11 * 60;
    r.rt.update();
    expect(status(r, 'obj_hear_concern')).toBe('available');
  });

  it('a witness who leaves applies the authored outcome instead of leaving the objective stuck', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    expect(status(r, 'obj_corroborate_visitors')).toBe('active');
    r.w.availability.npc_resident_01 = 'gone'; // the only other independent firsthand source
    r.rt.update();
    expect(status(r, 'obj_corroborate_visitors')).toBe('partial'); // authored: partial
    expect(r.rt.evidence.records()).toHaveLength(1); // what was already learned is kept
    expect(status(r, 'obj_learn_window')).toBe('available'); // the chain continues from partial
  });

  it('an away witness is still reachable (they return)', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.w.availability.npc_resident_01 = 'away';
    r.rt.update();
    expect(status(r, 'obj_corroborate_visitors')).toBe('active');
  });

  it('every source gone with nothing learned: the authored expire applies, and dependents end', () => {
    const r = rig();
    for (const id of ['npc_vendor_01', 'npc_resident_01', 'npc_voter_03']) r.w.availability[id] = 'gone';
    r.rt.update();
    expect(status(r, 'obj_hear_concern')).toBe('expired');
    expect(r.rt.missions.missionStatus('mission_uncertain_concern')).toBe('failed');
  });

  it('fallback ends the objective partial and opens the fallback objective', () => {
    const c = fixture();
    const objs = c.missions[0]!.objectives;
    objs[1]!.onSourceUnavailable = 'fallback';
    objs[1]!.fallbackObjectiveId = 'obj_alt_check';
    objs.push({ id: 'obj_alt_check', textKey: 'inv.obj.alt', requirement: { kind: 'discover_claim', claimId: 'claim_disruption_near_close' }, prerequisites: [], startsLocked: true, essential: false, onSourceUnavailable: 'partial' });
    const r = rig(c);
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.w.availability.npc_resident_01 = 'gone';
    r.rt.update();
    expect(status(r, 'obj_corroborate_visitors')).toBe('partial');
    expect(status(r, 'obj_alt_check')).toBe('available');
  });

  it('terminal objectives never reopen, even if evidence is later disproven or the window reopens', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    expect(status(r, 'obj_hear_concern')).toBe('resolved');
    r.rt.evidence.disprove('claim_visitors_asked_closing', 9);
    r.w.minutes = 8 * 60;
    r.rt.update();
    expect(status(r, 'obj_hear_concern')).toBe('resolved');
  });

  it('dialogue can point at an objective (available -> active) but cannot resolve one', () => {
    const r = rig();
    expect(r.rt.handleObjectiveRequest('obj_hear_concern', 'resolved')).toBe(false);
    expect(r.rt.handleObjectiveRequest('obj_corroborate_visitors', 'active')).toBe(false); // still locked
    expect(r.rt.handleObjectiveRequest('obj_hear_concern', 'active')).toBe(true);
    expect(status(r, 'obj_hear_concern')).toBe('active');
  });

  it('keeps optional missions separate from primary ones', () => {
    const c = fixture();
    c.missions.push({ id: 'mission_confused_voter', kind: 'optional', titleKey: 'inv.mission.confused', objectives: [
      { id: 'obj_confused', textKey: 'inv.obj.confused', requirement: { kind: 'discover_claim', claimId: 'claim_visitors_asked_closing' }, prerequisites: [], essential: false, window: { closesAtMinutes: 9 * 60 + 30 }, onSourceUnavailable: 'partial' }] });
    const r = rig(c);
    r.w.minutes = 9 * 60 + 30;
    r.rt.update();
    expect(r.rt.missions.missionStatus('mission_confused_voter')).toBe('failed'); // optional task lapsed
    expect(r.rt.missions.missionStatus('mission_uncertain_concern')).toBe('in_progress'); // primary unaffected
    const j = r.rt.journal({ showOutdated: true });
    expect(j.missions.map((m) => `${m.missionId}:${m.kind}`)).toEqual(['mission_uncertain_concern:primary', 'mission_confused_voter:optional']);
  });
});

describe('scenario revision: durable facts stay, predictions go stale, recovery works', () => {
  it('commits scenario, evidence and objectives together and offers a recovery path', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors'); // observation: durable
    r.tell('npc_resident_01', 'know_resident_saw_visitors');
    r.tell('npc_observer_01', 'know_observer_overheard_close'); // prediction under revision 0
    expect(status(r, 'obj_report_close_concern')).toBe('available');

    r.w.seconds = 1000;
    const result = applyScenarioRevision({ content: EXAMPLE_INVESTIGATION, scenario: START, evidence: r.rt.evidence.records(), objectives: r.rt.missions.statuses(), toVariantId: 'variant_concern_midday', atSeconds: 1000 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(r.rt.commitRevision(result)).toBe(true);
    expect(r.rt.scenarioState!.revision).toBe(1);

    const byClaim = (c: string) => r.rt.evidence.recordsFor(c).map((e) => e.status);
    expect(byClaim('claim_visitors_asked_closing')).toEqual(['corroborated', 'corroborated']); // observations untouched
    expect(byClaim('claim_disruption_near_close')).toEqual(['outdated']); // prediction invalidated
    expect(status(r, 'obj_report_close_concern')).toBe('superseded');
    expect(status(r, 'obj_reverify_window')).toBe('available');

    // Recovery: a new lead under the new revision, then report.
    r.tell('npc_resident_01', 'know_resident_overheard_midday');
    expect(r.rt.evidence.recordsFor('claim_disruption_midday')[0]!.applicableRevision).toBe(1);
    expect(status(r, 'obj_reverify_window')).toBe('resolved');
    expect(status(r, 'obj_report_revised_concern')).toBe('available');
    expect(r.rt.report('claim_disruption_midday', 'presiding_official')).toMatchObject({ ok: true });
  });

  it('Hard hides "outdated" until a contradiction is discovered; the journal shows unverified meanwhile', () => {
    const r = rig();
    r.tell('npc_observer_01', 'know_observer_overheard_close');
    const result = applyScenarioRevision({ content: EXAMPLE_INVESTIGATION, scenario: START, evidence: r.rt.evidence.records(), objectives: r.rt.missions.statuses(), toVariantId: 'variant_concern_midday', atSeconds: 1000 });
    if (!result.ok) throw new Error('revision refused');
    r.rt.commitRevision(result);
    expect(r.rt.journal({ showOutdated: false }).evidence[0]!.status).toBe('unverified');
    expect(r.rt.journal({ showOutdated: true }).evidence[0]!.status).toBe('outdated');
  });

  it('refuses a result that does not follow from the current scenario', () => {
    const r = rig();
    const result = applyScenarioRevision({ content: EXAMPLE_INVESTIGATION, scenario: START, evidence: [], objectives: r.rt.missions.statuses(), toVariantId: 'variant_concern_midday', atSeconds: 1000 });
    if (!result.ok) throw new Error('revision refused');
    expect(r.rt.commitRevision({ ...result, scenario: { ...result.scenario, revision: 5 } })).toBe(false);
    expect(r.rt.commitRevision({ ...result, scenario: { ...result.scenario, seed: 'other' } })).toBe(false);
    expect(r.rt.scenarioState!.revision).toBe(0);
    expect(status(r, 'obj_reverify_window')).toBe('locked');
  });
});

describe('persistence and privacy', () => {
  it('round-trips through a snapshot and never trusts independence or access from the save', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.tell('npc_resident_01', 'know_resident_saw_visitors');
    r.tell('npc_observer_01', 'know_observer_overheard_close');
    r.tell('npc_voter_03', 'know_voter_heard_visitors');
    r.w.minutes = 13 * 60;
    r.rt.update();
    r.rt.report('claim_disruption_near_close', 'presiding_official');
    const snap = JSON.parse(JSON.stringify(r.rt.snapshot()));

    const r2 = rig();
    expect(r2.rt.restore(snap)).toBe(true);
    expect(r2.rt.missions.statuses()).toEqual(r.rt.missions.statuses());
    expect(r2.rt.evidence.records()).toEqual(r.rt.evidence.records());
    expect(r2.rt.missions.reportedUnverified()).toEqual(['obj_report_close_concern']);
    expect(r2.tell('npc_vendor_01', 'know_vendor_saw_visitors')).toBe(false); // processed ids survive: no replay

    // Forge the hearsay echo as firsthand from a new group: provenance is rebuilt from content.
    const forged = structuredClone(snap) as { evidence: EvidenceRecord[] };
    const echo = forged.evidence.find((e) => e.knowledgeId === 'know_voter_heard_visitors')!;
    (echo as { access: string }).access = 'firsthand';
    (echo as { independenceGroupId: string }).independenceGroupId = 'grp_forged';
    const r3 = rig();
    r3.rt.restore(forged as never);
    expect(r3.rt.evidence.independentSources('claim_visitors_asked_closing')).toBe(2); // vendor + resident, not the echo
    const rebuilt = r3.rt.evidence.records().find((e) => e.knowledgeId === 'know_voter_heard_visitors')!;
    expect([rebuilt.access, rebuilt.independenceGroupId]).toEqual(['hearsay', 'grp_vendor_stall']);
    // Wrong seed or garbage is refused / dropped.
    expect(rig(EXAMPLE_INVESTIGATION, { ...START, seed: 'x' }).rt.restore(snap)).toBe(false);
    expect(r3.rt.restore(undefined)).toBe(false);
    r3.rt.evidence.restore([{ nope: true } as never, null as never]);
    expect(r3.rt.evidence.records()).toEqual([]);
  });

  it('reset returns to the start while keeping the loaded content', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.rt.reset();
    expect(r.rt.evidence.records()).toEqual([]);
    expect(status(r, 'obj_hear_concern')).toBe('available');
    expect(status(r, 'obj_corroborate_visitors')).toBe('locked');
    expect(r.tell('npc_vendor_01', 'know_vendor_saw_visitors')).toBe(true); // a new run may hear it again
  });

  it('the journal projection carries no hidden fields', () => {
    const r = rig();
    r.tell('npc_vendor_01', 'know_vendor_saw_visitors');
    r.tell('npc_voter_03', 'know_voter_heard_visitors');
    const text = JSON.stringify(r.rt.journal({ showOutdated: true }));
    for (const hidden of ['allegiance', 'fictional_antagonist', 'variant', 'truth', 'revision', 'independence', 'grp_', 'know_', 'sourceRole', 'roleId', 'npc_voter_07', 'npc_resident_01', 'cover']) {
      expect(text).not.toContain(hidden);
    }
  });

  it('with no content the runtime is inert', () => {
    const rt = new InvestigationRuntime({ clockMinutes: () => 600, availability: () => 'available' }, () => 0);
    rt.update();
    expect(rt.journal({ showOutdated: true })).toEqual({ missions: [], clues: [], objectives: [], evidence: [], observations: [] });
    expect(rt.knows('a', 'b')).toBe(false);
  });
});

describe('content validation for missions and clues', () => {
  const codes = (c: InvestigationContent): ValidationCode[] => validateInvestigationContent(c).map((i) => i.code);

  it('accepts the fixture, clues included', () => {
    expect(validateInvestigationContent(EXAMPLE_INVESTIGATION)).toEqual([]);
  });

  it('rejects a clue that points at nobody in a variant where its claim is true', () => {
    const c = fixture();
    c.variants[0]!.assignments = c.variants[0]!.assignments.filter((a) => a.npcId !== 'npc_observer_01');
    expect(codes(c)).toContain('clue_unsatisfiable');
  });

  it('rejects a clue whose claim differs from its objective, and a clue with a dangling objective', () => {
    const c = fixture();
    (c.clues![0] as { claimId: string }).claimId = 'claim_disruption_midday';
    expect(codes(c)).toContain('clue_mismatch');
    const d = fixture();
    (d.clues![0] as { objectiveId: string }).objectiveId = 'obj_nope';
    expect(codes(d)).toContain('missing_ref');
  });

  it('rejects an orphan objective that nothing ever opens', () => {
    const c = fixture();
    c.variants[1]!.opens = [];
    c.variants[1]!.supersedes = [];
    expect(codes(c)).toContain('orphan_objective');
  });

  it('still rejects dependency cycles and the single-source soft lock', () => {
    const c = fixture();
    c.missions[0]!.objectives[0]!.prerequisites = ['obj_corroborate_visitors'];
    expect(codes(c)).toContain('prerequisite_cycle');
    const d = fixture();
    d.variants[0]!.assignments = d.variants[0]!.assignments.filter((a) => a.npcId !== 'npc_resident_01');
    expect(codes(d)).toContain('single_source_essential');
  });

  it('counts only firsthand groups for an expiring corroboration objective, any access for a discover objective', () => {
    const issues = (c: InvestigationContent) => validateInvestigationContent(c).filter((i) => i.code === 'single_source_essential').map((i) => i.path);
    const expiring = () => {
      const c = fixture();
      c.missions[0]!.objectives.find((o) => o.id === 'obj_corroborate_visitors')!.onSourceUnavailable = 'expire';
      return c;
    };
    // Two firsthand groups (vendor, resident): corroboration is attainable, nothing flagged.
    expect(issues(expiring())).toEqual([]);
    // The resident now only heard it: two groups by any access, one firsthand. Corroboration can never happen, so the
    // corroborate objective is flagged; the discover objective (a hearsay lead satisfies it) is not.
    const c = expiring();
    c.knowledge.find((k) => k.id === 'know_resident_saw_visitors')!.access = 'hearsay';
    expect(issues(c)).toEqual(['objectives.obj_corroborate_visitors', 'objectives.obj_corroborate_visitors', 'objectives.obj_corroborate_visitors']);
    // A belief source does not count either.
    const d = expiring();
    d.knowledge.find((k) => k.id === 'know_resident_saw_visitors')!.access = 'belief';
    expect(issues(d)).toContain('objectives.obj_corroborate_visitors');
    expect(issues(d)).not.toContain('objectives.obj_hear_concern');
  });
});
