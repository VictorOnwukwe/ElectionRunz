import { TypedEmitter } from '../core/TypedEmitter';
import {
  domainEventId,
  TERMINAL_OBJECTIVE_STATUSES,
  OBJECTIVE_STATUSES,
  type ClaimId,
  type ClueDef,
  type InvestigationContent,
  type InvestigationDomainEvent,
  type MissionDef,
  type MissionStatus,
  type NpcAvailability,
  type NpcId,
  type ObjectiveDef,
  type ObjectiveId,
  type ObjectiveStatus,
  type RoleId,
  type ScenarioVariantDef,
} from './contracts';
import type { EvidenceJournal } from './EvidenceJournal';
import { resolveSources } from './investigationRules';

/**
 * The owner of objective state. Objectives move only forward:
 *
 *   locked -> available -> active -> resolved | partial | expired | superseded
 *
 * - available: prerequisites are met (and any time window has opened). The objective's clues become visible.
 * - active: the player has engaged (holds some related evidence or was pointed at it).
 * - resolved: the requirement is met. partial / expired: the authored graceful outcome, because the window closed
 *   or no source can be reached. superseded: replaced by a scenario revision.
 * A terminal status is never left (the revision rule's active/available -> superseded is the one exception, and it
 * arrives through `commitRevision`). Nothing requires collecting every clue: a mission is complete when its
 * ESSENTIAL objectives are resolved; optional objectives and optional civic missions never block it.
 *
 * It reads the evidence journal, the clock (fictional minutes) and who is still reachable, and changes state only in
 * `evaluate()`, which is idempotent and safe to call as often as wanted. It holds no hidden truth beyond what it must
 * consult to know whether a source can still be reached; that knowledge never leaves this class (see `cluesFor`).
 */

export interface MissionWorld {
  /** Fictional minutes since midnight, from the election clock. */
  clockMinutes(): number;
  /** The running scenario variant, if any (no scenario means no source-reachability checks). */
  variant(): ScenarioVariantDef | undefined;
  availability(npcId: NpcId): NpcAvailability;
  scenarioRevision(): number;
}

export interface MissionGraphEvents {
  objectiveChanged: { readonly event: InvestigationDomainEvent & { readonly type: 'objective_changed' } };
  missionChanged: { readonly missionId: string; readonly from: MissionStatus; readonly to: MissionStatus };
  /** Anything changed; for cheap redraws. */
  changed: Record<string, never>;
}

export type ReportResult =
  | { readonly ok: true; readonly outcome: 'resolved' | 'unverified_reported'; readonly objectiveId: ObjectiveId }
  | { readonly ok: false; readonly reason: 'no_objective' | 'no_evidence' };

export class MissionGraph {
  readonly events = new TypedEmitter<MissionGraphEvents>();

  private readonly missions: readonly MissionDef[];
  private readonly defs = new Map<ObjectiveId, ObjectiveDef>();
  private readonly missionOf = new Map<ObjectiveId, string>();
  private readonly cluesByObjective = new Map<ObjectiveId, ClueDef[]>();
  private readonly kGroup: ReadonlyMap<string, string>;
  private state = new Map<ObjectiveId, ObjectiveStatus>();
  private missionState = new Map<string, MissionStatus>();
  /** Report objectives whose claim was reported while still unverified: they end `partial`, not `expired`. */
  private reported = new Set<ObjectiveId>();
  private lastAtSeconds = 0;

  constructor(
    private readonly content: InvestigationContent,
    private readonly evidence: EvidenceJournal,
    private readonly world: MissionWorld,
  ) {
    this.missions = content.missions;
    for (const m of content.missions) {
      for (const o of m.objectives) {
        this.defs.set(o.id, o);
        this.missionOf.set(o.id, m.id);
        this.state.set(o.id, 'locked');
      }
    }
    for (const c of content.clues ?? []) {
      const list = this.cluesByObjective.get(c.objectiveId) ?? [];
      list.push(c);
      this.cluesByObjective.set(c.objectiveId, list);
    }
    this.kGroup = new Map(content.knowledge.map((k) => [k.id, k.independenceGroupId]));
    for (const m of this.missions) this.missionState.set(m.id, 'locked');
  }

  // ------------------------------------------------------------------ reading

  statusOf(id: ObjectiveId): ObjectiveStatus | undefined {
    return this.state.get(id);
  }

  statuses(): Readonly<Record<ObjectiveId, ObjectiveStatus>> {
    return Object.fromEntries(this.state);
  }

  missionStatus(missionId: string): MissionStatus {
    return this.missionState.get(missionId) ?? 'locked';
  }

  isPrimary(missionId: string): boolean {
    return this.missions.find((m) => m.id === missionId)?.kind === 'primary';
  }

  /**
   * The clues the player may see now: those of objectives that are available or active. Only text keys and ids are
   * returned: no source role, no person, nothing about who holds what.
   */
  cluesFor(options: { readonly includeSuperseded?: boolean } = {}): readonly { readonly clueId: string; readonly objectiveId: ObjectiveId; readonly textKey: string }[] {
    const out: { clueId: string; objectiveId: ObjectiveId; textKey: string }[] = [];
    for (const [objectiveId, list] of this.cluesByObjective) {
      const s = this.state.get(objectiveId);
      // A journal that cannot show a revision yet (Hard) keeps the superseded objective's leads, as the player knew them.
      if (s !== 'available' && s !== 'active' && !(options.includeSuperseded && s === 'superseded')) continue;
      for (const c of list) out.push({ clueId: c.id, objectiveId, textKey: c.textKey });
    }
    return out;
  }

  // ------------------------------------------------------------------ writing

  /**
   * Brings every objective up to date with the evidence, the clock and who can still be reached. Runs to a fixed
   * point (an objective resolving can unlock the next), bounded by the number of objectives.
   */
  evaluate(atSeconds: number): void {
    this.lastAtSeconds = atSeconds;
    let changedAny = false;
    for (let pass = 0; pass <= this.defs.size; pass++) {
      let changed = false;
      for (const o of this.defs.values()) changed = this.step(o) || changed;
      if (!changed) break;
      changedAny = true;
    }
    if (this.updateMissions() || changedAny) this.events.emit('changed', {});
  }

  /** Dialogue may point the player at an objective (available -> active); it can never resolve one. */
  requestActive(id: ObjectiveId): boolean {
    if (this.state.get(id) !== 'available') return false;
    this.set(id, 'active');
    this.evaluate(this.lastAtSeconds);
    return true;
  }

  /**
   * The player reports a claim to someone of `toRoleId`. Resolves the matching objective only when the claim is
   * corroborated; an unverified claim is recorded as reported with uncertainty (the objective then ends `partial`
   * if its window closes) and the player can keep verifying and report again. Nothing is reported without evidence.
   */
  report(claimId: ClaimId, toRoleId: RoleId, atSeconds: number): ReportResult {
    this.evaluate(atSeconds);
    const objective = [...this.defs.values()].find((o) => {
      const s = this.state.get(o.id);
      return o.requirement.kind === 'report_claim' && o.requirement.claimId === claimId && o.requirement.toRoleId === toRoleId && (s === 'available' || s === 'active');
    });
    if (!objective) return { ok: false, reason: 'no_objective' };
    const status = this.evidence.claimStatus(claimId);
    if (status === 'unknown' || status === 'disproven' || status === 'outdated') return { ok: false, reason: 'no_evidence' };
    if (status === 'corroborated') {
      this.reported.delete(objective.id);
      this.set(objective.id, 'resolved');
      this.evaluate(atSeconds);
      return { ok: true, outcome: 'resolved', objectiveId: objective.id };
    }
    this.reported.add(objective.id);
    if (this.state.get(objective.id) === 'available') this.set(objective.id, 'active');
    this.evaluate(atSeconds);
    return { ok: true, outcome: 'unverified_reported', objectiveId: objective.id };
  }

  /** Commits the objective half of an atomic scenario revision (see `applyScenarioRevision`). */
  commitRevision(objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>, atSeconds: number): void {
    for (const [id, to] of Object.entries(objectives)) {
      if (this.defs.has(id) && this.state.get(id) !== to) this.state.set(id, to);
    }
    this.evaluate(atSeconds);
    this.events.emit('changed', {});
  }

  reset(): void {
    for (const id of this.state.keys()) this.state.set(id, 'locked');
    for (const id of this.missionState.keys()) this.missionState.set(id, 'locked');
    this.reported.clear();
    this.lastAtSeconds = 0;
    this.events.emit('changed', {});
  }

  /** Restores statuses from a save. Unknown ids and invalid statuses are dropped; objectives not saved stay locked. */
  restore(objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>> | undefined, reportedUnverified: readonly ObjectiveId[] | undefined): void {
    for (const id of this.state.keys()) this.state.set(id, 'locked');
    for (const [id, s] of Object.entries(objectives ?? {})) {
      if (this.defs.has(id) && OBJECTIVE_STATUSES.includes(s)) this.state.set(id, s);
    }
    this.reported = new Set((reportedUnverified ?? []).filter((id) => this.defs.get(id)?.requirement.kind === 'report_claim'));
    // Mission standings are derived: take them silently, without announcing changes that already happened.
    for (const m of this.missions) this.missionState.set(m.id, this.deriveMission(m));
    this.events.emit('changed', {});
  }

  reportedUnverified(): readonly ObjectiveId[] {
    return [...this.reported];
  }

  dispose(): void {
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private set(id: ObjectiveId, to: ObjectiveStatus): void {
    const from = this.state.get(id) ?? 'locked';
    if (from === to) return;
    this.state.set(id, to);
    const event = {
      type: 'objective_changed' as const,
      objectiveId: id,
      from,
      to,
      eventId: domainEventId('objective_changed', id, to),
      atSeconds: this.lastAtSeconds,
      scenarioRevision: this.world.scenarioRevision(),
    };
    this.events.emit('objectiveChanged', { event });
  }

  private prerequisitesMet(o: ObjectiveDef): boolean {
    return o.prerequisites.every((p) => {
      const s = this.state.get(p);
      return s === 'resolved' || s === 'partial';
    });
  }

  /** One transition attempt for one objective. Returns whether it changed. */
  private step(o: ObjectiveDef): boolean {
    const status = this.state.get(o.id)!;
    if (TERMINAL_OBJECTIVE_STATUSES.includes(status)) return false;
    const minutes = this.world.clockMinutes();
    const closed = o.window?.closesAtMinutes !== undefined && minutes >= o.window.closesAtMinutes;

    if (status === 'locked') {
      const opened = o.window?.opensAtMinutes === undefined || minutes >= o.window.opensAtMinutes;
      // A recovery objective waiting on a revision that never came is not part of this run: its window closing is
      // not a failure (it would otherwise hold the mission at partial).
      if (closed && !o.startsLocked && !this.dormant(o.id)) return this.close(o);
      // A prerequisite that ended without being met (expired, superseded) can never unlock this: end it too, so the
      // mission reaches a terminal standing instead of waiting forever.
      if (!o.startsLocked && o.prerequisites.some((p) => this.state.get(p) === 'expired' || this.state.get(p) === 'superseded')) {
        this.set(o.id, 'expired');
        return true;
      }
      if (!o.startsLocked && opened && this.prerequisitesMet(o)) {
        this.set(o.id, 'available');
        return true;
      }
      return false;
    }

    // available or active: requirement first, so meeting it on the closing minute still counts.
    const r = o.requirement;
    if (r.kind === 'discover_claim' && this.evidence.liveRecordsFor(r.claimId).length > 0) return this.finish(o, 'resolved');
    if (r.kind === 'corroborate_claim' && this.evidence.claimStatus(r.claimId) === 'corroborated') return this.finish(o, 'resolved');
    if (closed) return this.close(o);
    if (status === 'available' && r.kind !== 'report_claim' && this.evidence.recordsFor(r.claimId).length > 0) {
      this.set(o.id, 'active');
      return true;
    }
    if (this.sourcesGone(o)) return this.applyUnavailable(o);
    return false;
  }

  private finish(o: ObjectiveDef, to: ObjectiveStatus): boolean {
    this.set(o.id, to);
    return true;
  }

  /** The window closed: a reported-but-unverified claim ends `partial`; otherwise the authored outcome applies. */
  private close(o: ObjectiveDef): boolean {
    this.set(o.id, this.reported.has(o.id) ? 'partial' : 'expired');
    return true;
  }

  /** True when the objective's requirement can no longer be met because nobody who could help is reachable. */
  private sourcesGone(o: ObjectiveDef): boolean {
    const variant = this.world.variant();
    if (!variant) return false; // No scenario yet: nothing to judge.
    const r = o.requirement;
    if (r.kind === 'report_claim') {
      const reporters = this.content.npcs.filter((n) => n.roleId === r.toRoleId);
      return reporters.length > 0 && reporters.every((n) => this.world.availability(n.id) === 'gone');
    }
    const held = this.evidence.liveRecordsFor(r.claimId);
    const resolution = resolveSources(o, variant, this.content, (id) => this.world.availability(id), held);
    if (resolution.kind === 'unavailable') return r.kind === 'discover_claim' ? held.length === 0 : true;
    if (r.kind === 'discover_claim') return false;
    // Corroboration needs two independent firsthand groups in total: those held plus those still reachable.
    const groups = new Set(held.filter((e) => e.access === 'firsthand').map((e) => e.independenceGroupId));
    for (const opt of resolution.options) if (opt.independent) groups.add(this.kGroup.get(opt.knowledgeId) ?? opt.knowledgeId);
    return groups.size < 2;
  }

  /** Authored graceful outcome. `fallback` ends this objective partial and opens its fallback objective. */
  private applyUnavailable(o: ObjectiveDef): boolean {
    switch (o.onSourceUnavailable) {
      case 'expire':
        this.set(o.id, 'expired');
        return true;
      case 'partial':
        this.set(o.id, 'partial');
        return true;
      case 'fallback': {
        this.set(o.id, 'partial');
        const f = o.fallbackObjectiveId;
        if (f && this.state.get(f) === 'locked') this.set(f, 'available');
        return true;
      }
    }
  }

  /** Mission standing from its essential objectives (all objectives when none is marked essential). */
  private deriveMission(m: MissionDef): MissionStatus {
    // Recovery objectives that were never opened are not part of this run's path, so they do not hold the mission open.
    const states = m.objectives.map((o) => ({ o, s: this.state.get(o.id) ?? 'locked' })).filter((x) => !this.dormant(x.o.id));
    if (states.length === 0) return 'locked';
    const all = states.some((x) => x.o.essential) ? states.filter((x) => x.o.essential) : states;
    // A superseded objective no longer applies: a revision replaced it with a recovery path, so it is judged by that
    // path, not counted as unmet (unless everything was superseded, which the revision rule never allows).
    const essential = all.some((x) => x.s !== 'superseded') ? all.filter((x) => x.s !== 'superseded') : all;
    const terminal = (s: ObjectiveStatus) => TERMINAL_OBJECTIVE_STATUSES.includes(s);
    if (essential.every((x) => terminal(x.s))) {
      if (essential.every((x) => x.s === 'resolved')) return 'complete';
      return essential.some((x) => x.s === 'resolved' || x.s === 'partial') ? 'partial' : 'failed';
    }
    return states.every((x) => x.s === 'locked') ? 'locked' : 'in_progress';
  }

  /** Locked, and either waiting to be opened by a recovery path or depending on something that is. Not part of this run's path. */
  private dormant(id: ObjectiveId, seen: Set<ObjectiveId> = new Set()): boolean {
    const o = this.defs.get(id);
    if (!o || this.state.get(id) !== 'locked' || seen.has(id)) return false;
    seen.add(id);
    return !!o.startsLocked || o.prerequisites.some((p) => this.dormant(p, seen));
  }

  private updateMissions(): boolean {
    let changed = false;
    for (const m of this.missions) {
      const next = this.deriveMission(m);
      const prev = this.missionState.get(m.id) ?? 'locked';
      if (next !== prev) {
        this.missionState.set(m.id, next);
        this.events.emit('missionChanged', { missionId: m.id, from: prev, to: next });
        changed = true;
      }
    }
    return changed;
  }
}
