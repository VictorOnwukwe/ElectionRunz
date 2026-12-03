import type { EvidenceRecord, EvidenceStatus, InvestigationContent, KnowledgeAccess, MissionStatus, ObjectiveId, ObjectiveStatus, TextKey } from './contracts';

/**
 * Player-known read model. UI and phone consume only this. It is built from what the player has discovered and has
 * no field for allegiance, variant, revision, claim truth or cover. (Secrecy against devtools is not guaranteed in a
 * client-only game; the rule is that production UI and logs never read hidden state.)
 */
export interface JournalEvidenceView {
  readonly evidenceId: string;
  readonly claimTextKey: TextKey;
  /** Opaque handle for the UI to look up the person's display name; never rendered as-is. */
  readonly sourceNpcId: string;
  readonly access: KnowledgeAccess;
  readonly acquiredAtSeconds: number;
  readonly status: EvidenceStatus;
  /** For a disputed account: the wording of the claims it conflicts with, so conflicting accounts read as such. */
  readonly conflictingTextKeys: readonly TextKey[];
}

export interface JournalClueView {
  readonly clueId: string;
  readonly objectiveId: ObjectiveId;
  readonly textKey: TextKey;
}

export interface JournalMissionView {
  readonly missionId: string;
  readonly titleKey: TextKey;
  readonly kind: 'primary' | 'optional';
  readonly status: MissionStatus;
}

export interface JournalObjectiveView {
  readonly objectiveId: ObjectiveId;
  readonly textKey: TextKey;
  readonly status: Exclude<ObjectiveStatus, 'locked'>;
}

export interface JournalView {
  readonly missions: readonly JournalMissionView[];
  /** Clues of objectives that are available or active. Environmental descriptions only: no names, no roles. */
  readonly clues: readonly JournalClueView[];
  readonly objectives: readonly JournalObjectiveView[];
  readonly evidence: readonly JournalEvidenceView[];
}

export interface JournalProjectionOptions {
  /**
   * Whether the player has grounds to see that a prediction is outdated. Easy/Medium: true after a revision; Hard:
   * only once a contradiction has been discovered (Prompt 43, `InvestigationRuntime.revisionVisible`). When false,
   * outdated shows as unverified, superseded objectives show as active and recovery objectives stay hidden.
   */
  readonly showOutdated: boolean;
}

export function projectJournal(
  content: InvestigationContent,
  objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>,
  evidence: readonly EvidenceRecord[],
  options: JournalProjectionOptions,
  extra: { readonly missions?: Readonly<Record<string, MissionStatus>>; readonly clues?: readonly JournalClueView[] } = {},
): JournalView {
  const claimText = new Map(content.claims.map((c) => [c.id, c.textKey]));
  const objectiveViews: JournalObjectiveView[] = [];
  // Without grounds to see a revision (Hard, before a contradiction is found), the journal shows the plan as the player
  // last understood it: superseded objectives read as still active and the revision's recovery objectives (and their
  // clues) stay out of view. Nothing hidden is added either way.
  const recovery = new Set<string>();
  if (!options.showOutdated) {
    const defs = content.missions.flatMap((m) => m.objectives);
    const isRecovery = (id: string, seen = new Set<string>()): boolean => {
      const o = defs.find((d) => d.id === id);
      if (!o || seen.has(id)) return false;
      seen.add(id);
      return !!o.startsLocked || o.prerequisites.some((p) => isRecovery(p, seen));
    };
    for (const o of defs) if (isRecovery(o.id)) recovery.add(o.id);
  }
  for (const m of content.missions) {
    for (const o of m.objectives) {
      const raw = objectives[o.id] ?? 'locked';
      if (raw === 'locked' || recovery.has(o.id)) continue;
      const status = raw === 'superseded' && !options.showOutdated ? 'active' : raw;
      objectiveViews.push({ objectiveId: o.id, textKey: o.textKey, status });
    }
  }
  const contradicts = new Map(content.claims.map((c) => [c.id, c.contradicts ?? []]));
  const heldClaims = new Set(evidence.filter((r) => r.status !== 'outdated' && r.status !== 'disproven').map((r) => r.claimId));
  return {
    missions: content.missions.map((m) => ({ missionId: m.id, titleKey: m.titleKey, kind: m.kind, status: extra.missions?.[m.id] ?? 'locked' })),
    clues: (extra.clues ?? []).filter((c) => !recovery.has(c.objectiveId)),
    objectives: objectiveViews,
    evidence: evidence.map((r) => ({
      evidenceId: r.id,
      claimTextKey: claimText.get(r.claimId) ?? r.claimId,
      sourceNpcId: r.sourceNpcId,
      access: r.access,
      acquiredAtSeconds: r.acquiredAtSeconds,
      status: r.status === 'outdated' && !options.showOutdated ? 'unverified' : r.status,
      conflictingTextKeys: r.status === 'disputed' ? (contradicts.get(r.claimId) ?? []).filter((o) => heldClaims.has(o)).map((o) => claimText.get(o) ?? o) : [],
    })),
  };
}
