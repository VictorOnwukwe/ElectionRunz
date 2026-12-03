import type { EvidenceRecord, EvidenceStatus, InvestigationContent, KnowledgeAccess, MissionStatus, ObjectiveDef, ObjectiveId, ObjectiveStatus, TextKey } from './contracts';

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
  readonly missionId: string;
  readonly textKey: TextKey;
  readonly status: Exclude<ObjectiveStatus, 'locked'>;
  /** What kind of step it is (visible from the objective's own wording): find out, confirm, or tell an official. */
  readonly kind: 'find_out' | 'confirm' | 'report';
  /** Authored closing time, fictional minutes since midnight, when the objective has one. */
  readonly closesAtMinutes?: number;
  /**
   * How many accounts the player holds for this objective's claim, counted as the player understands them (an account
   * the player cannot yet know is outdated still counts). People, not independence: whether two people talked to each
   * other is not something the journal claims to know.
   */
  readonly accounts: number;
}

/**
 * Reserved for physical discovery (Prompts 50-51): something the player noticed and may have reported. Only what the
 * player saw and what an official said; never an undiscovered object or its hidden classification.
 */
export interface JournalObservationView {
  readonly observationId: string;
  readonly textKey: TextKey;
  readonly acquiredAtSeconds: number;
  readonly status: 'noted' | 'reported' | 'acknowledged' | 'cleared' | 'secured';
}

export interface JournalView {
  readonly missions: readonly JournalMissionView[];
  /** Clues of objectives that are available or active. Environmental descriptions only: no names, no roles. */
  readonly clues: readonly JournalClueView[];
  readonly objectives: readonly JournalObjectiveView[];
  readonly evidence: readonly JournalEvidenceView[];
  /** Physical observations (empty until Prompts 50-51 add an owner). */
  readonly observations: readonly JournalObservationView[];
}

export interface JournalProjectionOptions {
  /**
   * Whether the player has grounds to see that a prediction is outdated. Easy/Medium: true after a revision; Hard:
   * only once a contradiction has been discovered (Prompt 43, `InvestigationRuntime.revisionVisible`). When false,
   * outdated shows as unverified, superseded objectives show as they would without the revision (hidden until
   * their prerequisites are met, then open with their leads, closing at their own time) and recovery objectives stay
   * hidden.
   */
  readonly showOutdated: boolean;
  /**
   * Election clock, minutes since midnight. Used only by the masked view: a masked objective closes at its own closing
   * time, as it would have without the revision.
   */
  readonly nowMinutes?: number;
}

export function projectJournal(
  content: InvestigationContent,
  objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>,
  evidence: readonly EvidenceRecord[],
  options: JournalProjectionOptions,
  extra: {
    readonly missions?: Readonly<Record<string, MissionStatus>>;
    readonly clues?: readonly JournalClueView[];
    /** Reports the player already made as unconfirmed (player-known: they made them), for the masked Hard view. */
    readonly reportedUnverified?: readonly ObjectiveId[];
  } = {},
): JournalView {
  const claimText = new Map(content.claims.map((c) => [c.id, c.textKey]));
  const objectiveViews: JournalObjectiveView[] = [];
  // Without grounds to see a revision (Hard, before a contradiction is found), the journal shows the plan as the player
  // last understood it: superseded objectives read as still open and the revision's recovery objectives (and their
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
  const defsById = new Map(content.missions.flatMap((m) => m.objectives).map((o) => [o.id, o]));
  const kindOf = (o: ObjectiveDef) => (o.requirement.kind === 'discover_claim' ? 'find_out' : o.requirement.kind === 'corroborate_claim' ? 'confirm' : 'report');
  const accountsFor = (o: ObjectiveDef) =>
    evidence.filter((e) => e.claimId === o.requirement.claimId && e.status !== 'disproven' && (e.status !== 'outdated' || !options.showOutdated)).length;
  // Masked (Hard, no grounds yet): the status the objective would have now if the revision had not happened, so
  // nothing about it visibly changes. A revision can supersede an objective that had not opened yet; it stays hidden
  // until its prerequisites are met (as the player sees them), exactly as without the revision, and it closes at its
  // own closing time. Once open, a report is active only after an unconfirmed report; a find-out/confirm objective is
  // active once the player holds an account for it.
  const masked = new Map<ObjectiveId, ObjectiveStatus>();
  const shownStatus = (id: ObjectiveId, depth = 0): ObjectiveStatus => {
    const raw = objectives[id] ?? 'locked';
    if (raw !== 'superseded' || options.showOutdated) return raw;
    const cached = masked.get(id);
    if (cached) return cached;
    const o = defsById.get(id);
    let status: ObjectiveStatus = 'locked';
    if (o && !o.startsLocked && depth < defsById.size) {
      const prerequisitesMet = o.prerequisites.every((p) => ['resolved', 'partial'].includes(shownStatus(p, depth + 1)));
      const closes = o.window?.closesAtMinutes;
      const opens = o.window?.opensAtMinutes;
      if (prerequisitesMet && (opens === undefined || options.nowMinutes === undefined || options.nowMinutes >= opens)) {
        if (closes !== undefined && options.nowMinutes !== undefined && options.nowMinutes >= closes) status = 'expired';
        else {
          const wasActive = kindOf(o) === 'report' ? (extra.reportedUnverified ?? []).includes(o.id) : accountsFor(o) > 0;
          status = wasActive ? 'active' : 'available';
        }
      }
    }
    masked.set(id, status);
    return status;
  };
  for (const m of content.missions) {
    for (const o of m.objectives) {
      const status = shownStatus(o.id);
      if (status === 'locked' || recovery.has(o.id)) continue;
      const kind = kindOf(o);
      const accounts = accountsFor(o);
      objectiveViews.push({
        objectiveId: o.id,
        missionId: m.id,
        textKey: o.textKey,
        status,
        kind,
        ...(o.window?.closesAtMinutes !== undefined ? { closesAtMinutes: o.window.closesAtMinutes } : {}),
        accounts,
      });
    }
  }
  const contradicts = new Map(content.claims.map((c) => [c.id, c.contradicts ?? []]));
  const heldClaims = new Set(evidence.filter((r) => r.status !== 'outdated' && r.status !== 'disproven').map((r) => r.claimId));
  return {
    missions: content.missions.map((m) => ({ missionId: m.id, titleKey: m.titleKey, kind: m.kind, status: extra.missions?.[m.id] ?? 'locked' })),
    // Leads only for objectives the player sees as open (a masked objective that has not opened shows none).
    clues: (extra.clues ?? []).filter((c) => {
      const v = objectiveViews.find((x) => x.objectiveId === c.objectiveId);
      return !!v && (v.status === 'available' || v.status === 'active');
    }),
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
    observations: [],
  };
}
