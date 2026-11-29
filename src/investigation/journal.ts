import type { EvidenceRecord, EvidenceStatus, InvestigationContent, KnowledgeAccess, ObjectiveId, ObjectiveStatus, TextKey } from './contracts';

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
}

export interface JournalObjectiveView {
  readonly objectiveId: ObjectiveId;
  readonly textKey: TextKey;
  readonly status: Exclude<ObjectiveStatus, 'locked'>;
}

export interface JournalView {
  readonly objectives: readonly JournalObjectiveView[];
  readonly evidence: readonly JournalEvidenceView[];
}

export interface JournalProjectionOptions {
  /**
   * Whether the player has grounds to see that a prediction is outdated. Easy/Medium: true after a revision; Hard:
   * only once a contradiction has been discovered (Prompt 42). When false, outdated shows as unverified.
   */
  readonly showOutdated: boolean;
}

export function projectJournal(
  content: InvestigationContent,
  objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>,
  evidence: readonly EvidenceRecord[],
  options: JournalProjectionOptions,
): JournalView {
  const claimText = new Map(content.claims.map((c) => [c.id, c.textKey]));
  const objectiveViews: JournalObjectiveView[] = [];
  for (const m of content.missions) {
    for (const o of m.objectives) {
      const status = objectives[o.id] ?? 'locked';
      if (status !== 'locked') objectiveViews.push({ objectiveId: o.id, textKey: o.textKey, status });
    }
  }
  return {
    objectives: objectiveViews,
    evidence: evidence.map((r) => ({
      evidenceId: r.id,
      claimTextKey: claimText.get(r.claimId) ?? r.claimId,
      sourceNpcId: r.sourceNpcId,
      access: r.access,
      acquiredAtSeconds: r.acquiredAtSeconds,
      status: r.status === 'outdated' && !options.showOutdated ? 'unverified' : r.status,
    })),
  };
}
