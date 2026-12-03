import { describe, expect, it } from 'vitest';
import type { InvestigationContent, ScenarioState } from './contracts';
import { EvidenceJournal } from './EvidenceJournal';
import { applyScenarioRevision } from './investigationRules';
import { MissionGraph, type MissionWorld } from './MissionGraph';

/**
 * A stale prediction must not hide a fresh account of the same claim. The journal keeps every historical record, but
 * the claim-level status used by objectives and reporting is derived from current records only.
 */
const claims: InvestigationContent['claims'] = [
  { id: 'claim_plan', kind: 'prediction', textKey: 'inv.claim.plan', contradicts: ['claim_other'] },
  { id: 'claim_other', kind: 'prediction', textKey: 'inv.claim.other', contradicts: ['claim_plan'] },
  { id: 'claim_seen', kind: 'observation', textKey: 'inv.claim.seen' },
];

const knowledge: InvestigationContent['knowledge'] = [
  { id: 'know_old_plan', claimId: 'claim_plan', access: 'firsthand', independenceGroupId: 'grp_old' },
  { id: 'know_plan_a', claimId: 'claim_plan', access: 'firsthand', independenceGroupId: 'grp_a' },
  { id: 'know_plan_b', claimId: 'claim_plan', access: 'firsthand', independenceGroupId: 'grp_b' },
  { id: 'know_other', claimId: 'claim_other', access: 'firsthand', independenceGroupId: 'grp_other' },
  { id: 'know_seen', claimId: 'claim_seen', access: 'firsthand', independenceGroupId: 'grp_seen' },
];

const variants: InvestigationContent['variants'] = [
  {
    id: 'variant_start',
    threat: 'credible',
    truth: { claim_plan: true, claim_other: false, claim_seen: true },
    assignments: [],
  },
  {
    id: 'variant_revised',
    threat: 'credible',
    truth: { claim_plan: false, claim_other: true, claim_seen: false },
    assignments: [],
    revisionOf: 'variant_start',
  },
];

const mission: InvestigationContent['missions'][number] = {
  id: 'mission_plan',
  kind: 'primary',
  titleKey: 'inv.mission.plan',
  objectives: [
    {
      id: 'obj_report_plan',
      textKey: 'inv.obj.report_plan',
      requirement: { kind: 'report_claim', claimId: 'claim_plan', toRoleId: 'official' },
      prerequisites: [],
      essential: true,
      onSourceUnavailable: 'partial',
    },
    {
      id: 'obj_corroborate_plan',
      textKey: 'inv.obj.corroborate_plan',
      requirement: { kind: 'corroborate_claim', claimId: 'claim_plan' },
      prerequisites: [],
      essential: true,
      onSourceUnavailable: 'partial',
    },
  ],
};

const content: InvestigationContent = {
  npcs: [],
  claims,
  knowledge,
  variants,
  missions: [mission],
  dialogues: [],
};

const START: ScenarioState = {
  seed: 'revision-status',
  variantId: 'variant_start',
  revision: 0,
  revisionCount: 0,
  lastRevisionAtSeconds: null,
};

function journalRig() {
  let revision = 0;
  const journal = new EvidenceJournal(content, () => revision);
  return { journal, setRevision: (r: number) => (revision = r) };
}

/** Applies the authored revision rule to the journal's records, as the runtime would commit it. */
function revise(journal: EvidenceJournal, setRevision: (r: number) => void, atSeconds = 200): void {
  const result = applyScenarioRevision({
    content,
    scenario: START,
    evidence: journal.records(),
    objectives: {},
    toVariantId: 'variant_revised',
    atSeconds,
  });
  if (!result.ok) throw new Error(result.reason);
  setRevision(1);
  journal.commitRevision(result.evidence, atSeconds);
}

function missionRig() {
  const { journal, setRevision } = journalRig();
  const world: MissionWorld = {
    clockMinutes: () => 600,
    variant: () => undefined,
    availability: () => 'available',
    scenarioRevision: () => 1,
  };
  const missions = new MissionGraph(content, journal, world);
  return { journal, setRevision, missions };
}

describe('EvidenceJournal: current status versus stale history', () => {
  it('reads outdated only while no current record remains, and keeps the old record in the journal', () => {
    const { journal, setRevision } = journalRig();
    const old = journal.record('npc_old', 'know_old_plan', 100)!;
    expect(old.status).toBe('unverified');
    expect(journal.claimStatus('claim_plan')).toBe('unverified');

    revise(journal, setRevision);

    expect(journal.claimStatus('claim_plan')).toBe('outdated');
    expect(journal.recordsFor('claim_plan').map((r) => r.status)).toEqual(['outdated']);
    expect(journal.recordsFor('claim_plan')[0]!.id).toBe(old.id); // history preserved, not deleted
  });

  it('lets a fresh current record replace a stale one, then corroborates across independent current sources', () => {
    const { journal, setRevision } = journalRig();
    journal.record('npc_old', 'know_old_plan', 100);
    revise(journal, setRevision);

    // One new firsthand account under the new revision: current, but not corroborated.
    const freshA = journal.record('npc_a', 'know_plan_a', 300)!;
    expect(freshA.applicableRevision).toBe(1);
    expect(journal.claimStatus('claim_plan')).toBe('unverified');
    expect(journal.recordsFor('claim_plan').map((r) => r.status)).toEqual(['outdated', 'unverified']);
    expect(journal.recordsFor('claim_plan').length).toBe(2);

    // A second independent firsthand account corroborates the current claim.
    journal.record('npc_b', 'know_plan_b', 400);
    expect(journal.independentSources('claim_plan')).toBe(2);
    expect(journal.claimStatus('claim_plan')).toBe('corroborated');
    expect(journal.isAtLeast('claim_plan', 'corroborated')).toBe(true);
    // The stale record is still in the history, but no longer decides the claim.
    expect(journal.recordsFor('claim_plan').map((r) => r.status)).toEqual(['outdated', 'corroborated', 'corroborated']);
  });

  it('does not let a current record resurrect a disproven claim', () => {
    const { journal, setRevision } = journalRig();
    journal.record('npc_old', 'know_old_plan', 100);
    revise(journal, setRevision);
    journal.record('npc_a', 'know_plan_a', 300);
    journal.disprove('claim_plan', 350);

    expect(journal.claimStatus('claim_plan')).toBe('disproven');
    expect(journal.claimStatus('claim_plan')).not.toBe('outdated');
  });

  it('still counts a current contradiction against a fresh account', () => {
    const { journal, setRevision } = journalRig();
    journal.record('npc_old', 'know_old_plan', 100);
    revise(journal, setRevision);
    journal.record('npc_a', 'know_plan_a', 300);
    journal.record('npc_other', 'know_other', 310);

    expect(journal.claimStatus('claim_plan')).toBe('disputed');
    expect(journal.claimStatus('claim_other')).toBe('disputed');
  });
});

describe('MissionGraph: reporting and corroborating after a revision', () => {
  it('does not resolve a report or corroboration objective from stale evidence, then does once fresh evidence arrives', () => {
    const { journal, setRevision, missions } = missionRig();
    journal.record('npc_old', 'know_old_plan', 100);
    revise(journal, setRevision);
    missions.evaluate(300);

    expect(missions.statusOf('obj_report_plan')).toBe('available');
    // The stale record still counts as prior engagement for the corroboration task, but it cannot resolve it.
    expect(missions.statusOf('obj_corroborate_plan')).toBe('active');
    expect(journal.claimStatus('claim_plan')).toBe('outdated');
    expect(missions.report('claim_plan', 'official', 300)).toEqual({ ok: false, reason: 'no_evidence' });

    // One fresh account: reportable only as uncertain, and the corroboration objective stays open.
    journal.record('npc_a', 'know_plan_a', 310);
    missions.evaluate(310);
    expect(missions.report('claim_plan', 'official', 310)).toMatchObject({ ok: true, outcome: 'unverified_reported' });
    expect(missions.statusOf('obj_corroborate_plan')).toBe('active');

    // A second independent current account corroborates it: both objectives resolve.
    journal.record('npc_b', 'know_plan_b', 320);
    missions.evaluate(320);
    expect(journal.claimStatus('claim_plan')).toBe('corroborated');
    expect(missions.statusOf('obj_corroborate_plan')).toBe('resolved');
    expect(missions.report('claim_plan', 'official', 320)).toMatchObject({ ok: true, outcome: 'resolved' });
    expect(missions.statusOf('obj_report_plan')).toBe('resolved');
  });
});
