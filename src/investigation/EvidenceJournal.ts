import { TypedEmitter } from '../core/TypedEmitter';
import {
  domainEventId,
  type ClaimId,
  type EvidenceRecord,
  type EvidenceStatus,
  type InvestigationContent,
  type InvestigationDomainEvent,
  type KnowledgeId,
  type NpcId,
} from './contracts';
import { independentSourceCount } from './investigationRules';
import { hashString } from './rng';

/**
 * The owner of what the player has learned, with provenance. One record per (source, knowledge): telling the player
 * the same thing twice adds nothing. Status is derived, not granted:
 *
 *   unknown (no record) < unverified (one source, or only hearsay) < corroborated (>= 2 independent FIRSTHAND
 *   sources) ; disputed (a contradicting claim is also on record) ; outdated (a prediction from an earlier scenario
 *   revision) ; disproven (authoritative in-game state contradicts it).
 *
 * `outdated` and `disproven` are sticky on the record that carries them. Trust in the speaker is deliberately not an
 * input anywhere: how willing someone is to talk says nothing about whether what they said is true. Observations
 * (things seen) are kept across a revision; only predictions go stale. A stale record stays in the journal and in the
 * player's history, but the claim's current status ignores outdated records while any current record remains; it is
 * `outdated` only when nothing current is held for that claim.
 *
 * Pure logic: no DOM, no timers. It never reads hidden scenario truth; `disprove` is called by whichever owner holds
 * authoritative state (e.g. an official's confirmed process state).
 */

export type EvidenceMinimum = 'unverified' | 'corroborated';

export interface EvidenceJournalEvents {
  recorded: { readonly record: EvidenceRecord; readonly event: InvestigationDomainEvent };
  statusChanged: { readonly event: InvestigationDomainEvent };
  /** Anything changed (record added, status changed, reset, restore). For cheap redraws and re-evaluation. */
  changed: Record<string, never>;
}

/** Bounded so a long run can never grow without limit. */
export const MAX_EVIDENCE_RECORDS = 128;

export class EvidenceJournal {
  readonly events = new TypedEmitter<EvidenceJournalEvents>();

  private items: EvidenceRecord[] = [];
  private statusChanges = 0;
  private readonly knowledge: ReadonlyMap<KnowledgeId, InvestigationContent['knowledge'][number]>;
  private readonly claims: ReadonlyMap<ClaimId, InvestigationContent['claims'][number]>;

  constructor(
    content: Pick<InvestigationContent, 'claims' | 'knowledge'>,
    private readonly scenarioRevision: () => number,
  ) {
    this.knowledge = new Map(content.knowledge.map((k) => [k.id, k]));
    this.claims = new Map(content.claims.map((c) => [c.id, c]));
  }

  // ------------------------------------------------------------------ reading

  records(): readonly EvidenceRecord[] {
    return this.items;
  }

  recordsFor(claimId: ClaimId): readonly EvidenceRecord[] {
    return this.items.filter((r) => r.claimId === claimId);
  }

  /** Records that still count: not outdated by a revision and not disproven. */
  liveRecordsFor(claimId: ClaimId): readonly EvidenceRecord[] {
    return this.items.filter((r) => r.claimId === claimId && r.status !== 'outdated' && r.status !== 'disproven');
  }

  independentSources(claimId: ClaimId): number {
    return independentSourceCount(this.liveRecordsFor(claimId), claimId);
  }

  /** The claim's status, or `unknown` when the player holds nothing about it. */
  claimStatus(claimId: ClaimId): EvidenceStatus | 'unknown' {
    const rs = this.recordsFor(claimId);
    if (rs.length === 0) return 'unknown';
    // Historical records remain in the journal, but a revision-stale account must never override a current one. Only
    // when nothing current remains does the claim read as outdated (e.g. a superseded prediction with no re-check).
    const current = rs.filter((r) => r.status !== 'outdated');
    if (current.length === 0) return 'outdated';
    // A claim is only as settled as its most doubtful current record.
    for (const s of ['disproven', 'disputed'] as const) if (current.some((r) => r.status === s)) return s;
    return current.some((r) => r.status === 'corroborated') ? 'corroborated' : 'unverified';
  }

  /** For dialogue conditions: whether there is at least this much (live, undisputed) evidence for the claim. */
  isAtLeast(claimId: ClaimId, minimum: EvidenceMinimum): boolean {
    const s = this.claimStatus(claimId);
    if (minimum === 'unverified') return s === 'unverified' || s === 'corroborated' || s === 'disputed';
    return s === 'corroborated';
  }

  // ------------------------------------------------------------------ writing

  /**
   * The player learned `knowledgeId` from `sourceNpcId`. Returns the new record, or null when the knowledge is
   * unknown, this exact (source, knowledge) pair was already recorded, or the journal is full. Calling again with
   * the same pair (a repeated conversation, a replayed event) never adds weight.
   */
  record(sourceNpcId: NpcId, knowledgeId: KnowledgeId, atSeconds: number): EvidenceRecord | null {
    const k = this.knowledge.get(knowledgeId);
    if (!k) return null;
    const id = evidenceId(sourceNpcId, knowledgeId);
    if (this.items.some((r) => r.sourceNpcId === sourceNpcId && r.knowledgeId === knowledgeId) || this.items.length >= MAX_EVIDENCE_RECORDS) return null;
    const claim = this.claims.get(k.claimId);
    const revision = this.scenarioRevision();
    const record: EvidenceRecord = {
      id,
      claimId: k.claimId,
      knowledgeId,
      sourceNpcId,
      independenceGroupId: k.independenceGroupId,
      access: k.access,
      acquiredAtSeconds: atSeconds,
      // Observations are durable; predictions belong to the scenario revision they were learned under.
      applicableRevision: claim?.kind === 'prediction' ? revision : null,
      status: 'unverified',
    };
    this.items = [...this.items, record];
    const event: InvestigationDomainEvent = { type: 'evidence_recorded', evidenceId: id, claimId: k.claimId, eventId: domainEventId('evidence_recorded', id), atSeconds, scenarioRevision: revision };
    this.events.emit('recorded', { record, event });
    this.refresh(atSeconds);
    this.events.emit('changed', {});
    return record;
  }

  /** Authoritative state contradicts the claim (e.g. an official confirmed the opposite). Sticky. */
  disprove(claimId: ClaimId, atSeconds: number): void {
    let any = false;
    this.items = this.items.map((r) => {
      if (r.claimId !== claimId || r.status === 'disproven') return r;
      any = true;
      this.announce(r, 'disproven', atSeconds);
      return { ...r, status: 'disproven' as const };
    });
    if (any) {
      this.refresh(atSeconds);
      this.events.emit('changed', {});
    }
  }

  /** Commits the evidence half of an atomic scenario revision (see `applyScenarioRevision`), then re-derives. */
  commitRevision(records: readonly EvidenceRecord[], atSeconds: number): void {
    this.items = [...records];
    this.refresh(atSeconds);
    this.events.emit('changed', {});
  }

  reset(): void {
    this.items = [];
    this.statusChanges = 0;
    this.events.emit('changed', {});
  }

  /** Replaces the held records from a save. Unknown knowledge, bad statuses and duplicates are dropped. */
  restore(records: readonly EvidenceRecord[] | undefined): void {
    this.items = [];
    const seen = new Set<string>();
    for (const r of records ?? []) {
      if (!r || typeof r !== 'object' || !this.knowledge.has(r.knowledgeId) || typeof r.sourceNpcId !== 'string') continue;
      if (seen.has(`${r.sourceNpcId}|${r.knowledgeId}`)) continue;
      if (!STATUSES.includes(r.status) || typeof r.sourceNpcId !== 'string' || !Number.isFinite(r.acquiredAtSeconds)) continue;
      const k = this.knowledge.get(r.knowledgeId)!;
      // Provenance fields come from content, not from the save, so a tampered save cannot upgrade independence.
      seen.add(`${r.sourceNpcId}|${r.knowledgeId}`);
      this.items.push({ ...r, id: evidenceId(r.sourceNpcId, r.knowledgeId), claimId: k.claimId, independenceGroupId: k.independenceGroupId, access: k.access });
      if (this.items.length >= MAX_EVIDENCE_RECORDS) break;
    }
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  /** Re-derives every non-sticky status from the whole set, emitting one event per actual change. */
  private refresh(atSeconds: number): void {
    const next = this.items.map((r) => {
      if (r.status === 'outdated' || r.status === 'disproven') return r;
      const status = this.derive(r);
      if (status === r.status) return r;
      this.announce(r, status, atSeconds);
      return { ...r, status };
    });
    this.items = next;
  }

  /**
   * A contradicting account makes a claim disputed, unless the claim is corroborated (>= 2 independent firsthand
   * sources) and every rival has fewer independent firsthand sources: then the weaker rival stays disputed and this
   * claim stays corroborated. So an unreliable rumour can confuse the player but never makes the truth unknowable
   * (Prompt 42); accounts of equal weight still dispute each other.
   */
  private derive(r: EvidenceRecord): EvidenceStatus {
    const claim = this.claims.get(r.claimId);
    const own = independentSourceCount(this.liveRecordsFor(r.claimId), r.claimId);
    const rivals = (claim?.contradicts ?? []).filter((other) => this.liveRecordsFor(other).length > 0);
    if (rivals.length > 0) {
      const outweighs = own >= 2 && rivals.every((other) => independentSourceCount(this.liveRecordsFor(other), other) < own);
      return outweighs ? 'corroborated' : 'disputed';
    }
    return own >= 2 ? 'corroborated' : 'unverified';
  }

  private announce(r: EvidenceRecord, to: EvidenceStatus, atSeconds: number): void {
    const event: InvestigationDomainEvent = {
      type: 'evidence_status_changed',
      evidenceId: r.id,
      from: r.status,
      to,
      eventId: domainEventId('evidence_status_changed', r.id, to, ++this.statusChanges),
      atSeconds,
      scenarioRevision: this.scenarioRevision(),
    };
    this.events.emit('statusChanged', { event });
  }
}

const STATUSES: readonly EvidenceStatus[] = ['unverified', 'corroborated', 'disputed', 'outdated', 'disproven'];

/**
 * Deterministic and opaque: the same source telling the same thing is the same record, and the id reveals neither
 * the knowledge nor who holds what (it is shown in the journal, so it must not carry content ids).
 */
export function evidenceId(sourceNpcId: NpcId, knowledgeId: KnowledgeId): string {
  return `ev_${hashString(`${sourceNpcId}|${knowledgeId}`).toString(36)}`;
}
