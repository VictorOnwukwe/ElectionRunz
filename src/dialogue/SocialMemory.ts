/**
 * Bounded, per-run social memory for conversations (Prompt 39).
 *
 * It remembers only what a person would plausibly remember about meeting the player: how often they talked, when
 * they last talked, a capped sense of familiarity, whether the player helped them, and which topics were already
 * discussed. It deliberately holds no trust value, readiness, civic points, evidence or hidden allegiance: talking
 * to somebody repeatedly can never farm a score, reveal a rare branch or change public metrics.
 *
 * Familiarity is flavour only (it picks a warmer or more familiar line). It rises once per new conversation and
 * stops at `MAX_FAMILIARITY`, so a long run has a fixed upper bound of remembered detail per person and a fixed
 * number of remembered people. Everything is in-memory and reset with the run; there is no checkpoint state yet.
 */

export interface SocialRecord {
  /** New conversations opened with this person, capped at `MAX_CONVERSATIONS`. */
  readonly conversations: number;
  /** Election-clock seconds at the last conversation (or null before the first). */
  readonly lastAtSeconds: number | null;
  /** 0 = never spoken; capped at `MAX_FAMILIARITY`. Flavour only. */
  readonly familiarity: number;
  /** Whether the player has helped this person. Set only by an owning system (idempotent). */
  readonly helped: boolean;
  /** Choices already discussed with this person (bounded). */
  readonly topics: readonly string[];
}

export interface SocialMemorySnapshot {
  readonly records: Readonly<Record<string, SocialRecord>>;
}

/** At this point the person talks like somebody they have met before; it never unlocks anything. */
export const MAX_FAMILIARITY = 4;
export const MAX_CONVERSATIONS = 999;
export const MAX_TOPICS_PER_NPC = 64;
/** Bound on remembered people, matching the dialogue engine's own memory bound. */
export const MAX_REMEMBERED_NPCS = 256;

interface Entry {
  conversations: number;
  lastAtSeconds: number | null;
  familiarity: number;
  helped: boolean;
  topics: Set<string>;
}

const isFiniteNonNegative = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n >= 0;

export class SocialMemory {
  private readonly entries = new Map<string, Entry>();

  /**
   * Records that a new conversation began. Resuming a paused conversation updates only `lastAtSeconds`; it does not
   * count as another meeting. Unknown or malformed ids are ignored rather than remembered.
   */
  noteConversation(npcId: string, atSeconds: number, options: { readonly resumed?: boolean } = {}): void {
    if (typeof npcId !== 'string' || npcId.length === 0) return;
    let e = this.entries.get(npcId);
    if (!e) {
      if (this.entries.size >= MAX_REMEMBERED_NPCS) return;
      e = { conversations: 0, lastAtSeconds: null, familiarity: 0, helped: false, topics: new Set() };
      this.entries.set(npcId, e);
    }
    if (isFiniteNonNegative(atSeconds)) e.lastAtSeconds = atSeconds;
    if (options.resumed) return;
    e.conversations = Math.min(MAX_CONVERSATIONS, e.conversations + 1);
    e.familiarity = Math.min(MAX_FAMILIARITY, e.familiarity + 1);
  }

  /** Marks a topic as already discussed with this person. Idempotent and bounded. */
  noteTopic(npcId: string, choiceId: string): void {
    if (typeof choiceId !== 'string' || choiceId.length === 0) return;
    const e = this.entry(npcId, true);
    if (!e || e.topics.has(choiceId) || e.topics.size >= MAX_TOPICS_PER_NPC) return;
    e.topics.add(choiceId);
  }

  hasDiscussed(npcId: string, choiceId: string): boolean {
    return this.entries.get(npcId)?.topics.has(choiceId) ?? false;
  }

  /** Set by the system that owns helping (e.g. a future mission hand-off). Repeat calls are harmless. */
  markHelped(npcId: string): void {
    const e = this.entry(npcId, true);
    if (e) e.helped = true;
  }

  familiarity(npcId: string): number {
    return this.entries.get(npcId)?.familiarity ?? 0;
  }

  conversationCount(npcId: string): number {
    return this.entries.get(npcId)?.conversations ?? 0;
  }

  lastConversationAt(npcId: string): number | null {
    return this.entries.get(npcId)?.lastAtSeconds ?? null;
  }

  wasHelped(npcId: string): boolean {
    return this.entries.get(npcId)?.helped ?? false;
  }

  /** A defensive copy (the game never mutates the returned topics). */
  get(npcId: string): SocialRecord | undefined {
    const e = this.entries.get(npcId);
    return e && {
      conversations: e.conversations,
      lastAtSeconds: e.lastAtSeconds,
      familiarity: e.familiarity,
      helped: e.helped,
      topics: [...e.topics],
    };
  }

  reset(): void {
    this.entries.clear();
  }

  snapshot(): SocialMemorySnapshot {
    const records: Record<string, SocialRecord> = {};
    for (const [id, e] of this.entries) {
      records[id] = {
        conversations: e.conversations,
        lastAtSeconds: e.lastAtSeconds,
        familiarity: e.familiarity,
        helped: e.helped,
        topics: [...e.topics],
      };
    }
    return { records };
  }

  /** Replaces all memory with a validated, bounded snapshot. Junk entries are dropped. */
  restore(snapshot: SocialMemorySnapshot | undefined): void {
    this.reset();
    const records = snapshot?.records;
    if (!records || typeof records !== 'object') return;
    for (const [id, raw] of Object.entries(records)) {
      if (this.entries.size >= MAX_REMEMBERED_NPCS) return;
      if (typeof id !== 'string' || id.length === 0 || !raw || typeof raw !== 'object') continue;
      const r = raw as Partial<SocialRecord>;
      const conversations = isFiniteNonNegative(r.conversations) ? Math.min(MAX_CONVERSATIONS, Math.floor(r.conversations)) : 0;
      const familiarity = isFiniteNonNegative(r.familiarity) ? Math.min(MAX_FAMILIARITY, Math.floor(r.familiarity)) : 0;
      const topics = new Set(
        (Array.isArray(r.topics) ? r.topics : []).filter((t): t is string => typeof t === 'string' && t.length > 0).slice(0, MAX_TOPICS_PER_NPC),
      );
      if (conversations === 0 && !r.helped && familiarity === 0 && topics.size === 0) continue;
      this.entries.set(id, {
        conversations,
        lastAtSeconds: isFiniteNonNegative(r.lastAtSeconds) ? r.lastAtSeconds : null,
        familiarity,
        helped: r.helped === true,
        topics,
      });
    }
  }

  private entry(npcId: string, create: boolean): Entry | undefined {
    if (typeof npcId !== 'string' || npcId.length === 0) return undefined;
    let e = this.entries.get(npcId);
    if (!e && create) {
      if (this.entries.size >= MAX_REMEMBERED_NPCS) return undefined;
      e = { conversations: 0, lastAtSeconds: null, familiarity: 0, helped: false, topics: new Set() };
      this.entries.set(npcId, e);
    }
    return e;
  }
}
