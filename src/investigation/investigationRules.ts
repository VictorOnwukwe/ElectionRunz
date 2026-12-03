import {
  domainEventId,
  TERMINAL_OBJECTIVE_STATUSES,
  type ClaimId,
  type EvidenceRecord,
  type InvestigationContent,
  type InvestigationDomainEvent,
  type NpcAvailability,
  type NpcId,
  type ObjectiveDef,
  type ObjectiveId,
  type ObjectiveStatus,
  type ScenarioState,
  type ScenarioVariantDef,
  type SourceUnavailableOutcome,
} from './contracts';

/**
 * Pure rules that later owners (mission/evidence/scenario, Prompts 40–42) must follow. They take state in and return
 * new state out, so the caller can commit every part of a change at once or not at all.
 */

// ---------------------------------------------------------------------------------------------------------------
// Corroboration
// ---------------------------------------------------------------------------------------------------------------

/**
 * Independent firsthand sources for a claim: distinct independence groups among firsthand records. Hearsay and
 * belief never count, and two records from one group (the same person twice, or a person and someone they told)
 * count once. Trust in the speaker is not an input: it affects willingness to talk, not the truth of the claim.
 */
export function independentSourceCount(records: readonly EvidenceRecord[], claimId: ClaimId): number {
  const groups = new Set<string>();
  for (const r of records) if (r.claimId === claimId && r.access === 'firsthand') groups.add(r.independenceGroupId);
  return groups.size;
}

// ---------------------------------------------------------------------------------------------------------------
// Scenario revision
// ---------------------------------------------------------------------------------------------------------------

export interface RevisionPolicy {
  /** Initially 1: one major revision per run. */
  readonly maxRevisions: number;
  /** Fictional seconds that must pass after a revision before another is considered. */
  readonly cooldownSeconds: number;
}

export const DEFAULT_REVISION_POLICY: RevisionPolicy = { maxRevisions: 1, cooldownSeconds: 600 };

export interface RevisionInput {
  readonly content: InvestigationContent;
  readonly scenario: ScenarioState;
  readonly evidence: readonly EvidenceRecord[];
  readonly objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>;
  readonly toVariantId: string;
  readonly atSeconds: number;
  readonly policy?: RevisionPolicy;
}

export type RevisionResult =
  | {
      readonly ok: true;
      readonly scenario: ScenarioState;
      readonly evidence: readonly EvidenceRecord[];
      readonly objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>;
      /** Exactly one scenario event, followed by the evidence/objective changes it caused. */
      readonly events: readonly InvestigationDomainEvent[];
    }
  | { readonly ok: false; readonly reason: 'unknown_variant' | 'not_a_revision_of_current' | 'revision_cap' | 'cooldown' | 'no_recovery' };

/**
 * The atomic revision rule:
 *  1. The target must be an authored revision of the running variant, under the cap and outside the cooldown.
 *  2. Durable observations (`applicableRevision === null`) are untouched.
 *  3. Predictions recorded under an earlier revision become `outdated` (internal; the journal decides when the
 *     player sees it, e.g. on Hard only after a discovered contradiction).
 *  4. Listed objectives are superseded unless already terminal; listed recovery objectives open.
 *  5. If an essential objective would be superseded with no recovery objective able to open, nothing changes.
 * The caller commits the returned scenario, evidence and objectives together, then saves.
 */
export function applyScenarioRevision(input: RevisionInput): RevisionResult {
  const policy = input.policy ?? DEFAULT_REVISION_POLICY;
  const target = input.content.variants.find((v) => v.id === input.toVariantId);
  if (!target) return { ok: false, reason: 'unknown_variant' };
  if (target.revisionOf !== input.scenario.variantId) return { ok: false, reason: 'not_a_revision_of_current' };
  if (input.scenario.revisionCount >= policy.maxRevisions) return { ok: false, reason: 'revision_cap' };
  const last = input.scenario.lastRevisionAtSeconds;
  if (last !== null && input.atSeconds - last < policy.cooldownSeconds) return { ok: false, reason: 'cooldown' };

  const objectiveDefs = new Map<string, ObjectiveDef>(input.content.missions.flatMap((m) => m.objectives).map((o) => [o.id, o]));
  const superseding = (target.supersedes ?? []).filter((id) => !TERMINAL_OBJECTIVE_STATUSES.includes(input.objectives[id] ?? 'locked'));
  const opening = (target.opens ?? []).filter((id) => {
    const s = input.objectives[id] ?? 'locked';
    return s === 'locked';
  });
  if (superseding.some((id) => objectiveDefs.get(id)?.essential) && opening.length === 0) return { ok: false, reason: 'no_recovery' };

  const toRevision = input.scenario.revision + 1;
  const base = { atSeconds: input.atSeconds, scenarioRevision: toRevision };
  const events: InvestigationDomainEvent[] = [
    {
      ...base,
      eventId: domainEventId('scenario_revised', toRevision, target.id),
      type: 'scenario_revised',
      fromVariantId: input.scenario.variantId,
      toVariantId: target.id,
      toRevision,
    },
  ];

  const evidence = input.evidence.map((r) => {
    if (r.applicableRevision === null || r.applicableRevision >= toRevision || r.status === 'outdated' || r.status === 'disproven') return r;
    events.push({ ...base, eventId: domainEventId('evidence_status_changed', r.id, toRevision), type: 'evidence_status_changed', evidenceId: r.id, from: r.status, to: 'outdated' });
    return { ...r, status: 'outdated' as const };
  });

  const objectives: Record<ObjectiveId, ObjectiveStatus> = { ...input.objectives };
  const move = (id: ObjectiveId, to: ObjectiveStatus) => {
    const from = objectives[id] ?? 'locked';
    objectives[id] = to;
    events.push({ ...base, eventId: domainEventId('objective_changed', id, toRevision), type: 'objective_changed', objectiveId: id, from, to });
  };
  for (const id of superseding) move(id, 'superseded');
  for (const id of opening) move(id, 'available');

  const scenario: ScenarioState = {
    ...input.scenario,
    variantId: target.id,
    revision: toRevision,
    revisionCount: input.scenario.revisionCount + 1,
    lastRevisionAtSeconds: input.atSeconds,
  };
  return { ok: true, scenario, evidence, objectives, events };
}

// ---------------------------------------------------------------------------------------------------------------
// Witness availability and fallback
// ---------------------------------------------------------------------------------------------------------------

export interface SourceOption {
  readonly npcId: NpcId;
  readonly knowledgeId: string;
  /** False when the option is hearsay/belief or shares a group with evidence already held. */
  readonly independent: boolean;
}

export type SourceResolution =
  | { readonly kind: 'sources'; readonly options: readonly SourceOption[] }
  | { readonly kind: 'unavailable'; readonly outcome: SourceUnavailableOutcome; readonly fallbackObjectiveId?: ObjectiveId };

/**
 * Who can still give the player an objective's claim in the running variant. `away` NPCs are listed (they return);
 * `gone` NPCs are not. With nobody left, the objective's authored unavailable outcome applies (partial, expire or
 * a fallback objective), so a vanished witness never leaves the mission silently stuck.
 */
export function resolveSources(
  objective: ObjectiveDef,
  variant: ScenarioVariantDef,
  content: InvestigationContent,
  availability: (npcId: NpcId) => NpcAvailability,
  heldEvidence: readonly EvidenceRecord[],
): SourceResolution {
  const claimId = objective.requirement.claimId;
  const kById = new Map(content.knowledge.map((k) => [k.id, k]));
  // Only firsthand evidence uses up a group: hearing an echo first must not make its firsthand origin "not independent"
  // (that would soft-lock corroboration whenever the player met the echo before the witness).
  const heldGroups = new Set(heldEvidence.filter((r) => r.claimId === claimId && r.access === 'firsthand').map((r) => r.independenceGroupId));
  const heldPairs = new Set(heldEvidence.map((r) => `${r.sourceNpcId}|${r.knowledgeId}`));
  const options: SourceOption[] = [];
  for (const a of variant.assignments) {
    if (availability(a.npcId) === 'gone') continue;
    for (const kid of a.knowledgeIds) {
      const k = kById.get(kid);
      if (!k || k.claimId !== claimId || heldPairs.has(`${a.npcId}|${kid}`)) continue;
      options.push({ npcId: a.npcId, knowledgeId: kid, independent: k.access === 'firsthand' && !heldGroups.has(k.independenceGroupId) });
    }
  }
  if (options.length > 0) return { kind: 'sources', options };
  return objective.fallbackObjectiveId
    ? { kind: 'unavailable', outcome: objective.onSourceUnavailable, fallbackObjectiveId: objective.fallbackObjectiveId }
    : { kind: 'unavailable', outcome: objective.onSourceUnavailable };
}

// ---------------------------------------------------------------------------------------------------------------
// Event deduplication
// ---------------------------------------------------------------------------------------------------------------

/**
 * Remembers processed event ids so a replayed or re-emitted event applies its effect once. Owners keep one each
 * (not a global bus) and persist `ids()` with their state.
 */
export class EventDeduper {
  private readonly seen = new Set<string>();

  constructor(initial: Iterable<string> = []) {
    for (const id of initial) this.seen.add(id);
  }

  /** True the first time an id is seen; false for every repeat. */
  accept(eventId: string): boolean {
    if (this.seen.has(eventId)) return false;
    this.seen.add(eventId);
    return true;
  }

  ids(): string[] {
    return [...this.seen];
  }

  reset(): void {
    this.seen.clear();
  }
}
