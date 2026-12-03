import { TypedEmitter } from '../../core/TypedEmitter';
import type { JournalView } from '../../investigation/journal';
import { formatClockTime } from '../../election/clock/ElectionClock';
import { CLOSING_SOON_MINUTES, type PhoneText } from './phoneModel';

/**
 * The phone's messages (Prompt 44): a bounded, deduplicated alert queue with read/unread state.
 *
 * Messages are derived from player-known changes only: the journal projection (a task opens or closes, an account is
 * noted, confirmed, disputed or no longer current), a task closing soon, and clock milestones. Each has a stable
 * internal key, used only for deduplication and never rendered: the same fact never produces a second message,
 * including after a reload (the seen keys are saved). Nothing is ever sent anywhere: these are in-game notes.
 *
 * Never holds a ballot choice, a person id in rendered text, or any hidden scenario value.
 */

export type PhoneMessageKind = 'welcome' | 'task' | 'outcome' | 'evidence' | 'deadline' | 'milestone';

export interface PhoneMessage {
  /** Internal dedupe key (never rendered). */
  readonly key: string;
  readonly kind: PhoneMessageKind;
  readonly text: PhoneText;
  readonly atSeconds: number;
  readonly read: boolean;
}

export interface PhoneSnapshot {
  readonly version: 1;
  readonly messages: readonly PhoneMessage[];
  readonly seen: readonly string[];
}

export interface PhoneInboxEvents {
  /** New messages arrived (already deduplicated), oldest first. */
  added: { readonly messages: readonly PhoneMessage[] };
  changed: Record<string, never>;
}

export const MAX_PHONE_MESSAGES = 40;
export const MAX_SEEN_KEYS = 400;
const KINDS: readonly PhoneMessageKind[] = ['welcome', 'task', 'outcome', 'evidence', 'deadline', 'milestone'];
/** Milestones worth a message (others are on the timeline only). */
export const MESSAGE_MILESTONES: readonly string[] = ['midday', 'pre_close', 'polls_close'];

export class PhoneInbox {
  readonly events = new TypedEmitter<PhoneInboxEvents>();
  private list: PhoneMessage[] = [];
  private seen: string[] = [];
  private seenSet = new Set<string>();
  /** > 0 while a multi-step derivation (journal sync) is in progress: only one change is announced at its end. */
  private batching = 0;

  get messages(): readonly PhoneMessage[] {
    return this.list;
  }

  get unreadCount(): number {
    return this.list.reduce((n, m) => n + (m.read ? 0 : 1), 0);
  }

  hasSeen(key: string): boolean {
    return this.seenSet.has(key);
  }

  /** Adds messages whose keys were never seen. Returns the ones actually added. */
  push(candidates: readonly Omit<PhoneMessage, 'read'>[]): readonly PhoneMessage[] {
    const added: PhoneMessage[] = [];
    for (const c of candidates) {
      if (this.seenSet.has(c.key)) continue;
      this.remember(c.key);
      const message: PhoneMessage = { ...c, read: false };
      this.list.push(message);
      added.push(message);
    }
    if (added.length === 0) return added;
    // Bounded: the oldest messages drop off; their keys stay seen, so they never come back.
    while (this.list.length > MAX_PHONE_MESSAGES) this.list.shift();
    this.events.emit('added', { messages: added });
    this.emitChanged();
    return added;
  }

  /** Marks keys as seen without a message (facts that need no alert, or a state known before this session). */
  markSeen(keys: readonly string[]): void {
    let changed = false;
    for (const k of keys) {
      if (this.seenSet.has(k)) continue;
      this.remember(k);
      changed = true;
    }
    if (changed) this.emitChanged();
  }

  markAllRead(): void {
    if (this.unreadCount === 0) return;
    this.list = this.list.map((m) => (m.read ? m : { ...m, read: true }));
    this.emitChanged();
  }

  /**
   * Derives messages from the current journal and clock. Called on journal changes and about once a second (closing
   * soon depends on time). Statuses that need no alert (an objective becoming active) are marked seen silently.
   *
   * The whole derivation is one change: silent seen keys and new messages both land before the single `changed`
   * event, so a checkpoint saved from that event contains the resulting inbox, never half of it.
   */
  syncJournal(journal: JournalView, nowMinutes: number, atSeconds: number): readonly PhoneMessage[] {
    const { candidates, silent } = this.derive(journal, nowMinutes, atSeconds);
    const seenBefore = this.seen.length;
    this.batching += 1;
    let added: readonly PhoneMessage[];
    try {
      this.markSeen(silent);
      added = this.push(candidates);
    } finally {
      this.batching -= 1;
    }
    if (added.length > 0 || this.seen.length !== seenBefore) this.emitChanged();
    return added;
  }

  /**
   * Treats everything the journal already shows as said, without a message (a save from before the phone existed,
   * so resuming it does not flood the inbox with old news).
   */
  prime(journal: JournalView, nowMinutes: number): void {
    const { candidates, silent } = this.derive(journal, nowMinutes, 0);
    this.markSeen([...silent, ...candidates.map((c) => c.key)]);
  }

  private derive(journal: JournalView, nowMinutes: number, atSeconds: number): { candidates: Omit<PhoneMessage, 'read'>[]; silent: string[] } {
    const candidates: Omit<PhoneMessage, 'read'>[] = [];
    const silent: string[] = [];
    for (const o of journal.objectives) {
      const key = `obj:${o.objectiveId}:${o.status}`;
      if (o.status === 'available' || (o.status === 'active' && !this.seenSet.has(`obj:${o.objectiveId}:available`))) {
        // First sight of a task (an objective can appear already active when evidence was found before it opened).
        candidates.push({ key: `obj:${o.objectiveId}:open`, kind: 'task', text: { key: 'phone.msg.task_new', keyParams: { task: o.textKey } }, atSeconds });
        silent.push(key);
      } else if (o.status === 'active') {
        silent.push(key);
      } else {
        candidates.push({ key, kind: 'outcome', text: { key: `phone.msg.task_${o.status}`, keyParams: { task: o.textKey } }, atSeconds });
      }
      if (
        (o.status === 'available' || o.status === 'active') &&
        o.closesAtMinutes !== undefined &&
        nowMinutes < o.closesAtMinutes &&
        o.closesAtMinutes - nowMinutes <= CLOSING_SOON_MINUTES
      ) {
        candidates.push({
          key: `soon:${o.objectiveId}`,
          kind: 'deadline',
          text: { key: 'phone.msg.closing_soon', params: { time: formatClockTime(o.closesAtMinutes) }, keyParams: { task: o.textKey } },
          atSeconds,
        });
      }
    }
    const byClaim = new Map<string, Set<string>>();
    for (const r of journal.evidence) {
      const set = byClaim.get(r.claimTextKey) ?? new Set<string>();
      set.add(r.status);
      byClaim.set(r.claimTextKey, set);
    }
    for (const [claim, statuses] of byClaim) {
      candidates.push({ key: `claim:${claim}:heard`, kind: 'evidence', text: { key: 'phone.msg.evidence_new', keyParams: { claim } }, atSeconds });
      for (const s of ['corroborated', 'disputed', 'outdated', 'disproven'] as const) {
        if (statuses.has(s)) candidates.push({ key: `claim:${claim}:${s}`, kind: 'evidence', text: { key: `phone.msg.evidence_${s}`, keyParams: { claim } }, atSeconds });
      }
    }
    return { candidates, silent };
  }

  milestone(id: string, atSeconds: number): readonly PhoneMessage[] {
    if (!MESSAGE_MILESTONES.includes(id)) return [];
    return this.push([{ key: `ms:${id}`, kind: 'milestone', text: { key: `phone.msg.milestone.${id}` }, atSeconds }]);
  }

  welcome(atSeconds: number): readonly PhoneMessage[] {
    return this.push([{ key: 'welcome', kind: 'welcome', text: { key: 'phone.msg.welcome' }, atSeconds }]);
  }

  reset(): void {
    this.list = [];
    this.seen = [];
    this.seenSet = new Set();
    this.emitChanged();
  }

  snapshot(): PhoneSnapshot {
    return { version: 1, messages: this.list.map((m) => ({ ...m })), seen: [...this.seen] };
  }

  /** Exact restore of messages, read state and seen keys. Malformed input resets to empty (returns false). */
  restore(v: unknown): boolean {
    this.list = [];
    this.seen = [];
    this.seenSet = new Set();
    const s = sanitisePhoneSnapshot(v);
    if (s) {
      for (const k of s.seen) this.remember(k);
      this.list = s.messages.map((m) => ({ ...m }));
    }
    this.emitChanged();
    return s !== null;
  }

  dispose(): void {
    this.events.clear();
  }

  /** One change notification for a state that actually changed; suppressed while a derivation is being assembled. */
  private emitChanged(): void {
    if (this.batching === 0) this.events.emit('changed', {});
  }

  private remember(key: string): void {
    this.seen.push(key);
    this.seenSet.add(key);
    while (this.seen.length > MAX_SEEN_KEYS) this.seenSet.delete(this.seen.shift()!);
  }
}

const isText = (v: unknown): v is PhoneText => {
  if (!v || typeof v !== 'object') return false;
  const t = v as Record<string, unknown>;
  if (typeof t.key !== 'string' || !t.key.startsWith('phone.')) return false;
  if (t.params !== undefined && !isFlatRecord(t.params, (x) => typeof x === 'string' || (typeof x === 'number' && Number.isFinite(x)))) return false;
  if (t.keyParams !== undefined && !isFlatRecord(t.keyParams, (x) => typeof x === 'string')) return false;
  return true;
};

function isFlatRecord(v: unknown, ok: (x: unknown) => boolean): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v) && Object.values(v as Record<string, unknown>).every(ok);
}

/**
 * Keeps only well-formed messages (known kind, `phone.*` text, string/number params, finite time) and string keys,
 * bounded to the caps. Anything else is dropped: a save can never carry other data under `phone`.
 */
export function sanitisePhoneSnapshot(v: unknown): PhoneSnapshot | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Record<string, unknown>;
  if (s.version !== 1 || !Array.isArray(s.messages) || !Array.isArray(s.seen)) return null;
  const messages: PhoneMessage[] = [];
  for (const m of s.messages.slice(-MAX_PHONE_MESSAGES)) {
    if (!m || typeof m !== 'object') continue;
    const r = m as Record<string, unknown>;
    if (typeof r.key !== 'string' || !KINDS.includes(r.kind as PhoneMessageKind) || !isText(r.text)) continue;
    if (typeof r.atSeconds !== 'number' || !Number.isFinite(r.atSeconds) || r.atSeconds < 0) continue;
    const text = r.text as PhoneText;
    messages.push({
      key: r.key,
      kind: r.kind as PhoneMessageKind,
      text: { key: text.key, ...(text.params ? { params: { ...text.params } } : {}), ...(text.keyParams ? { keyParams: { ...text.keyParams } } : {}) },
      atSeconds: r.atSeconds,
      read: r.read === true,
    });
  }
  const seen = s.seen.filter((k): k is string => typeof k === 'string').slice(-MAX_SEEN_KEYS);
  // Every kept message's key counts as seen, so a trimmed `seen` list can never re-add a message that is shown.
  for (const m of messages) if (!seen.includes(m.key)) seen.push(m.key);
  return { version: 1, messages, seen: seen.slice(-MAX_SEEN_KEYS) };
}
