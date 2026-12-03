import { TypedEmitter } from '../core/TypedEmitter';
import {
  INVESTIGATION_SNAPSHOT_VERSION,
  type Allegiance,
  type ClaimId,
  type InvestigationContent,
  type InvestigationDomainEvent,
  type InvestigationSnapshotV1,
  type KnowledgeId,
  type NpcAvailability,
  type NpcId,
  type ObjectiveId,
  type ObjectiveStatus,
  type RoleId,
  type ScenarioState,
  type ScenarioVariantDef,
} from './contracts';
import { EvidenceJournal } from './EvidenceJournal';
import { EventDeduper, type RevisionResult } from './investigationRules';
import { projectJournal, type JournalProjectionOptions, type JournalView } from './journal';
import { MissionGraph, type ReportResult } from './MissionGraph';

export const EMPTY_INVESTIGATION: InvestigationContent = { npcs: [], claims: [], knowledge: [], variants: [], missions: [], dialogues: [] };

/** What the runtime asks of the game. Every answer comes from a real owner (clock, roster). */
export interface InvestigationWorld {
  clockMinutes(): number;
  availability(npcId: NpcId): NpcAvailability;
}

export interface InvestigationRuntimeEvents {
  /** Evidence, objectives or scenario changed: the journal read model should be re-projected. */
  changed: Record<string, never>;
}

/**
 * Composes the two owners (evidence and missions) around one authored content bundle and one scenario state, and
 * is the single place dialogue results come in. It adds no state of its own beyond the scenario and the event
 * deduper. It holds hidden truth (assignments) only to answer "does this person know that?" for the dialogue
 * engine and "can this source still be reached?" for missions; the player-facing read model is `journal()`.
 *
 * Until a seeded generator exists (Prompt 41) the game runs it with empty content, so nothing happens; tests and
 * the dev console load a fixture with `load()`.
 */
export class InvestigationRuntime {
  readonly events = new TypedEmitter<InvestigationRuntimeEvents>();

  private content: InvestigationContent = EMPTY_INVESTIGATION;
  private scenario: ScenarioState | null = null;
  private deduper = new EventDeduper();
  /** Player-known (Hard): an official said an earlier account no longer matches what they are hearing. */
  private outdatedReported = false;
  /** True only inside `commitRevision`: change events are held until scenario, evidence and objectives all agree. */
  private committing = false;
  private offs: (() => void)[] = [];
  evidence!: EvidenceJournal;
  missions!: MissionGraph;

  constructor(private readonly world: InvestigationWorld, private readonly atSeconds: () => number) {
    this.load(EMPTY_INVESTIGATION, null);
  }

  // ------------------------------------------------------------------ setup

  /** Replaces content and scenario (a new run, the generator, or a dev fixture). Starts from nothing learned. */
  load(content: InvestigationContent, scenario: ScenarioState | null): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.evidence?.dispose();
    this.missions?.dispose();
    this.content = content;
    this.scenario = scenario;
    this.deduper = new EventDeduper();
    this.outdatedReported = false;
    this.evidence = new EvidenceJournal(content, () => this.scenario?.revision ?? 0);
    this.missions = new MissionGraph(content, this.evidence, {
      clockMinutes: () => this.world.clockMinutes(),
      variant: () => this.variant(),
      availability: (id) => this.world.availability(id),
      scenarioRevision: () => this.scenario?.revision ?? 0,
    });
    // While a revision commits, nothing is evaluated or announced: listeners must never see the half-applied state
    // (new evidence with the old objectives). The commit evaluates and announces once at the end.
    const changed = () => {
      if (!this.committing) this.events.emit('changed', {});
    };
    this.offs.push(
      this.evidence.events.on('changed', () => {
        if (this.committing) return;
        this.missions.evaluate(this.atSeconds());
        changed();
      }),
      this.missions.events.on('changed', changed),
    );
    this.missions.evaluate(this.atSeconds());
  }

  /** Back to nothing learned and every objective at its start, keeping the loaded content and scenario. */
  reset(): void {
    this.deduper.reset();
    this.outdatedReported = false;
    this.evidence.reset();
    this.missions.reset();
    this.missions.evaluate(this.atSeconds());
  }

  get loadedContent(): InvestigationContent {
    return this.content;
  }

  get scenarioState(): ScenarioState | null {
    return this.scenario;
  }

  private variant(): ScenarioVariantDef | undefined {
    return this.scenario ? this.content.variants.find((v) => v.id === this.scenario!.variantId) : undefined;
  }

  // ------------------------------------------------------------------ inputs

  /** Hidden: the person's allegiance in the running variant, or null when not part of the scenario (cover only). */
  allegianceOf(npcId: NpcId): Allegiance | null {
    return this.variant()?.assignments.find((a) => a.npcId === npcId)?.allegiance ?? null;
  }

  /** Hidden: the knowledge this person holds in the running variant (dev tooling and outcomes only). */
  heldKnowledge(npcId: NpcId): readonly KnowledgeId[] {
    return this.variant()?.assignments.find((a) => a.npcId === npcId)?.knowledgeIds ?? [];
  }

  /** Whether this person holds this knowledge in the running scenario variant (hidden; for dialogue outcomes only). */
  knows(npcId: NpcId, knowledgeId: KnowledgeId): boolean {
    return this.variant()?.assignments.some((a) => a.npcId === npcId && a.knowledgeIds.includes(knowledgeId)) ?? false;
  }

  /**
   * The dialogue engine's domain events. Knowledge becomes evidence (once: the event id and the (source, knowledge)
   * pair are both deduplicated). Cover signals are not ours (Prompt 42). Returns whether anything was recorded.
   */
  handleDialogueDomain(event: InvestigationDomainEvent): boolean {
    if (event.type !== 'knowledge_disclosed') return false;
    // Only what the person holds in the RUNNING variant can become evidence: after a revision, a stale disclosure
    // (e.g. a replayed event from before it) must not be recorded as fresh.
    if (this.scenario && !this.knows(event.npcId, event.knowledgeId)) return false;
    if (!this.deduper.accept(event.eventId)) return false;
    return this.evidence.record(event.npcId, event.knowledgeId, event.atSeconds) !== null;
  }

  /** Dialogue can point at an objective; it can never resolve one. Only available -> active is honoured. */
  handleObjectiveRequest(objectiveId: ObjectiveId, status: ObjectiveStatus): boolean {
    return status === 'active' ? this.missions.requestActive(objectiveId) : false;
  }

  /**
   * Reports a claim. Reporting something a revision made stale is refused with `outdated`: the official says it no
   * longer matches what they are hearing, which is also how a Hard player can discover the change (Prompt 43).
   */
  report(claimId: ClaimId, toRoleId: RoleId): ReportResult | { readonly ok: false; readonly reason: 'outdated' } {
    const result = this.missions.report(claimId, toRoleId, this.atSeconds());
    if (!result.ok && this.evidence.claimStatus(claimId) === 'outdated') {
      if (!this.outdatedReported) {
        this.outdatedReported = true;
        this.events.emit('changed', {});
      }
      return { ok: false, reason: 'outdated' };
    }
    return result;
  }

  /**
   * Whether the player has grounds to see the revision (outdated predictions, superseded objectives and the new
   * lead). 'immediate' (Easy/Medium): as soon as it happens. 'on_contradiction' (Hard): only after the player holds
   * a live account that contradicts a stale one or that itself announces a change (`revealsRevision`), or an
   * official refused a stale report. Never reads hidden truth.
   */
  revisionVisible(disclosure: 'immediate' | 'on_contradiction'): boolean {
    if ((this.scenario?.revision ?? 0) === 0) return false;
    if (disclosure === 'immediate' || this.outdatedReported) return true;
    const records = this.evidence.records();
    // An account whose own wording says something changed is grounds by itself (no earlier account needed).
    const announces = new Set(this.content.claims.filter((c) => c.revealsRevision).map((c) => c.id));
    if (records.some((r) => announces.has(r.claimId) && r.status !== 'outdated' && r.status !== 'disproven')) return true;
    const stale = new Set(records.filter((r) => r.status === 'outdated').map((r) => r.claimId));
    if (stale.size === 0) return false;
    const contradicts = new Map(this.content.claims.map((c) => [c.id, c.contradicts ?? []]));
    return records.some((r) => r.status !== 'outdated' && r.status !== 'disproven' && (contradicts.get(r.claimId) ?? []).some((c) => stale.has(c)));
  }

  /** Low-frequency tick (about once a second): windows closing and sources leaving need the clock, not an event. */
  update(): void {
    this.missions.evaluate(this.atSeconds());
  }

  /**
   * Commits a successful `applyScenarioRevision` result: scenario, evidence and objectives together or not at all
   * (the result is validated first; nothing is applied on a mismatch). Cover (Prompt 42) will be its caller.
   */
  commitRevision(result: Extract<RevisionResult, { ok: true }>): boolean {
    if (!this.scenario || result.scenario.seed !== this.scenario.seed || result.scenario.revision !== this.scenario.revision + 1) return false;
    if (!this.content.variants.some((v) => v.id === result.scenario.variantId)) return false;
    this.committing = true;
    try {
      this.scenario = result.scenario;
      this.evidence.commitRevision(result.evidence, this.atSeconds());
      this.missions.commitRevision(result.objectives, this.atSeconds());
      for (const e of result.events) this.deduper.accept(e.eventId);
    } finally {
      this.committing = false;
    }
    this.missions.evaluate(this.atSeconds());
    this.events.emit('changed', {});
    return true;
  }

  // ------------------------------------------------------------------ outputs

  /** The ONLY player-facing projection: discovered information, no hidden fields. */
  journal(options: JournalProjectionOptions): JournalView {
    const missions: Record<string, ReturnType<MissionGraph['missionStatus']>> = {};
    for (const m of this.content.missions) missions[m.id] = this.missions.missionStatus(m.id);
    return projectJournal(this.content, this.missions.statuses(), this.evidence.records(), { nowMinutes: this.world.clockMinutes(), ...options }, {
      missions,
      clues: this.missions.cluesFor({ includeSuperseded: !options.showOutdated }),
      reportedUnverified: this.missions.reportedUnverified(),
    });
  }

  snapshot(): InvestigationSnapshotV1 | null {
    if (!this.scenario) return null;
    return {
      version: INVESTIGATION_SNAPSHOT_VERSION,
      scenario: this.scenario,
      rng: {},
      objectives: this.missions.statuses(),
      evidence: [...this.evidence.records()],
      processedEventIds: this.deduper.ids(),
      reportedUnverified: this.missions.reportedUnverified(),
      ...(this.outdatedReported ? { outdatedReported: true } : {}),
    };
  }

  /** Restores onto the already loaded content. A snapshot for a different seed or variant is refused (false). */
  restore(s: InvestigationSnapshotV1 | undefined): boolean {
    if (!s || s.version !== INVESTIGATION_SNAPSHOT_VERSION || !this.scenario || s.scenario?.seed !== this.scenario.seed) return false;
    if (!this.content.variants.some((v) => v.id === s.scenario.variantId)) return false;
    this.scenario = s.scenario;
    this.deduper = new EventDeduper(Array.isArray(s.processedEventIds) ? s.processedEventIds.filter((x) => typeof x === 'string') : []);
    this.outdatedReported = s.outdatedReported === true;
    this.evidence.restore(s.evidence);
    this.missions.restore(s.objectives, s.reportedUnverified);
    this.missions.evaluate(this.atSeconds());
    return true;
  }

  dispose(): void {
    for (const off of this.offs) off();
    this.offs = [];
    this.evidence.dispose();
    this.missions.dispose();
    this.events.clear();
  }
}
