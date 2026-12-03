import { TypedEmitter } from '../core/TypedEmitter';
import {
  COVER_SAFE_INTENTS,
  DIALOGUE_EXIT,
  domainEventId,
  type ChoiceId,
  type DialogueChoice,
  type DialogueCondition,
  type DialogueGraph,
  type DialogueId,
  type DialogueNode,
  type DialogueNodeId,
  type InvestigationDomainEvent,
  type KnowledgeId,
  type NpcAvailability,
  type NpcId,
  type ObjectiveId,
  type ObjectiveStatus,
  type PersonalityId,
  type QueueState,
  type RoleId,
  type TextKey,
  type TopicIntent,
} from '../investigation/contracts';
import { EventDeduper } from '../investigation/investigationRules';
import { CROWD_MOOD_STATES, type CrowdMoodState } from '../election/mood/crowdMoodTypes';
import { SocialMemory, type SocialMemorySnapshot } from './SocialMemory';

/**
 * Finite, data-driven conversation engine. Pure logic: no DOM, no scene, no timers of its own.
 *
 * It owns exactly three things: the single active conversation (a lock), per-NPC trust, and bounded per-NPC
 * social memory (conversations, familiarity, discussed topics, helped flag, where an interrupted talk can resume).
 * Everything else is asked of the injected `DialogueWorld` and changed only by emitting events that the real owners
 * consume (knowledge, cover, objectives). Consequences are deduplicated by deterministic event ids, so replaying a
 * choice, a reload of the same graph or a double click can never apply an effect twice.
 *
 * The menu is built only from visible choices, and a choice that discloses knowledge looks the same whether or
 * not this NPC holds it: an NPC who does not know simply answers through `withheldNext`. Line variants may differ
 * with role, personality, mood, time, queue state and prior encounters, but never change what is on offer.
 */

/** What the engine may ask about the world. Every answer must come from the real owners. */
export interface DialogueWorld {
  availability(npcId: NpcId): NpcAvailability;
  personality(npcId: NpcId): PersonalityId | undefined;
  /** The NPC's visible role. Used only for flavour lines, never to label or mark a person in the UI. */
  role(npcId: NpcId): RoleId | undefined;
  mood(): CrowdMoodState;
  /** How busy the line is, a coarse visible context for casual talk. */
  queueState(): QueueState;
  /** Whether this NPC holds the knowledge in the running scenario variant (hidden: used only for outcomes). */
  knows(npcId: NpcId, knowledgeId: KnowledgeId): boolean;
  evidenceAtLeast(claimId: string, status: 'unverified' | 'corroborated'): boolean;
  objectiveStatus(objectiveId: ObjectiveId): ObjectiveStatus | undefined;
  /** Fictional minutes since midnight (from the election clock). */
  clockMinutes(): number;
  atSeconds(): number;
  scenarioRevision(): number;
  /**
   * Optional: a person who declines to talk right now although available (e.g. someone who cut the player off
   * earlier, Prompt 43). Returns a short acknowledgement key, or null. Never a lock, never an effect.
   */
  declines?(npcId: NpcId): TextKey | null;
}

/** `withdrew`: the person cut the conversation short (a guarded reaction, Prompt 43); not resumable. */
export type DialogueEndReason = 'completed' | 'user' | 'walked_away' | 'npc_unavailable' | 'interrupted' | 'reset' | 'withdrew';

/** The single choice offered while a person is cutting the conversation short. */
export const REACTION_LEAVE_CHOICE_ID = 'c_reaction_leave';
const REACTION_LEAVE_TEXT_KEY = 'dialogue.cover.c_ok';

export type DialogueStartResult =
  | { readonly ok: true; readonly resumed: boolean }
  | { readonly ok: false; readonly reason: 'busy_conversation' | 'unknown_dialogue' | 'deferred'; readonly deferKey?: TextKey };

export interface DialogueChoiceView {
  readonly id: ChoiceId;
  readonly textKey: TextKey;
  readonly intent: TopicIntent;
}

export interface DialogueView {
  readonly npcId: NpcId;
  readonly dialogueId: DialogueId;
  readonly nodeId: DialogueNodeId;
  readonly lineKey: TextKey;
  readonly choices: readonly DialogueChoiceView[];
}

export interface DialogueEvents {
  started: { readonly npcId: NpcId; readonly dialogueId: DialogueId; readonly resumed: boolean };
  /** The visible node changed (also after a refresh). */
  changed: { readonly view: DialogueView };
  chose: { readonly npcId: NpcId; readonly choiceId: ChoiceId; readonly intent: TopicIntent };
  /** Knowledge disclosed or a cover signal: consumed by the real owners, deduplicated by `eventId`. */
  domain: { readonly event: InvestigationDomainEvent };
  objectiveRequested: { readonly eventId: string; readonly objectiveId: ObjectiveId; readonly status: ObjectiveStatus };
  trustChanged: { readonly npcId: NpcId; readonly value: number; readonly delta: number };
  deferred: { readonly npcId: NpcId; readonly availability: NpcAvailability; readonly deferKey: TextKey };
  ended: { readonly npcId: NpcId; readonly dialogueId: DialogueId; readonly reason: DialogueEndReason };
}

export interface DialogueEngineOptions {
  readonly graphs: readonly DialogueGraph[];
  readonly world: DialogueWorld;
  /** Trust is clamped to [-trustLimit, trustLimit]; one effect moves at most `maxTrustStep`. */
  readonly trustLimit?: number;
  readonly maxTrustStep?: number;
}

export interface DialogueSnapshot {
  readonly trust: Readonly<Record<string, number>>;
  /** Capped social memory (conversations, familiarity, topics, helped). */
  readonly social?: SocialMemorySnapshot;
  /** Legacy shape: choices taken per NPC. Still accepted on restore. */
  readonly taken?: Readonly<Record<string, readonly string[]>>;
  readonly resume: Readonly<Record<string, string>>;
  readonly processedEventIds: readonly string[];
}

/** Brief acknowledgement shown when an NPC cannot talk right now. Keys exist in every language. */
export const DEFER_KEYS: Readonly<Record<Exclude<NpcAvailability, 'available'>, TextKey>> = {
  busy: 'dialogue.defer.busy',
  private: 'dialogue.defer.private',
  away: 'dialogue.defer.away',
  gone: 'dialogue.defer.gone',
};

const MOOD_RANK = new Map<string, number>(CROWD_MOOD_STATES.map((m, i) => [m, i]));
/** Bounds on remembered state so a long run can never grow without limit. */
const MAX_TAKEN_PER_NPC = 64;
const MAX_NPC_MEMORY = 256;

interface Active {
  readonly npcId: NpcId;
  readonly graph: DialogueGraph;
  nodeId: DialogueNodeId;
  /** Familiarity as it stood before this conversation began, so the opening line does not count itself. */
  readonly familiarityAtStart: number;
  /** A reaction shown in place of the next line (set by `react`, cleared by the next choice). */
  reaction: { readonly lineKey: TextKey; readonly end: boolean } | null;
}

export class DialogueEngine {
  readonly events = new TypedEmitter<DialogueEvents>();

  private readonly graphs = new Map<DialogueId, DialogueGraph>();
  private readonly nodeIndex = new Map<DialogueId, Map<DialogueNodeId, DialogueNode>>();
  private readonly world: DialogueWorld;
  private readonly trustLimit: number;
  private readonly maxTrustStep: number;
  private active: Active | null = null;
  private readonly trust = new Map<NpcId, number>();
  /** Bounded per-run social memory: conversations, familiarity, discussed topics, helped flag. */
  readonly social = new SocialMemory();
  private readonly resume = new Map<string, DialogueNodeId>();
  private deduper = new EventDeduper();

  constructor(options: DialogueEngineOptions) {
    this.world = options.world;
    this.trustLimit = options.trustLimit ?? 5;
    this.maxTrustStep = options.maxTrustStep ?? 2;
    for (const g of options.graphs) {
      this.graphs.set(g.id, g);
      this.nodeIndex.set(g.id, new Map(g.nodes.map((n) => [n.id, n])));
    }
  }

  // ------------------------------------------------------------------ reading

  /** The single conversation lock: true while any conversation is open. */
  get isActive(): boolean {
    return this.active !== null;
  }

  get activeNpcId(): NpcId | null {
    return this.active?.npcId ?? null;
  }

  trustOf(npcId: NpcId): number {
    return this.trust.get(npcId) ?? 0;
  }

  hasTaken(npcId: NpcId, choiceId: ChoiceId): boolean {
    return this.social.hasDiscussed(npcId, choiceId);
  }

  /** Capped familiarity with this person (0 = never spoken). Flavour only; never a score. */
  familiarityOf(npcId: NpcId): number {
    return this.social.familiarity(npcId);
  }

  /** Mark that the player helped this person. Owned by the system that grants the help; repeat calls are safe. */
  markHelped(npcId: NpcId): void {
    this.social.markHelped(npcId);
  }

  hasDialogue(id: DialogueId): boolean {
    return this.graphs.has(id);
  }

  /** What the player sees now, re-evaluated against the live world (so a phase or mission change shows at once). */
  view(): DialogueView | null {
    const a = this.active;
    if (!a) return null;
    const node = this.node(a.graph.id, a.nodeId);
    if (!node) return null;
    if (a.reaction?.end) {
      // The person is cutting the conversation short: their reaction and one way out, nothing else on offer.
      return { npcId: a.npcId, dialogueId: a.graph.id, nodeId: node.id, lineKey: a.reaction.lineKey, choices: [{ id: REACTION_LEAVE_CHOICE_ID, textKey: REACTION_LEAVE_TEXT_KEY, intent: 'greeting' }] };
    }
    const lineKey = a.reaction?.lineKey ?? this.lineKeyFor(a.npcId, node);
    return { npcId: a.npcId, dialogueId: a.graph.id, nodeId: node.id, lineKey, choices: this.visibleChoices(a.npcId, node) };
  }

  /**
   * Shows a reaction from the person in place of their next line (Prompt 43: a hidden antagonist turning guarded).
   * Called by the game while handling the choice's domain event. `end`: the person cuts the conversation short,
   * offering only a way out. Ignored when no conversation with this person is open. Changes no state but the view.
   */
  react(npcId: NpcId, lineKey: TextKey, end: boolean): boolean {
    const a = this.active;
    if (!a || a.npcId !== npcId) return false;
    a.reaction = { lineKey, end };
    return true;
  }

  // ------------------------------------------------------------------ control

  /**
   * Opens a conversation. Refused (never half-opened) when one is already open, the dialogue is unknown, or the
   * NPC cannot talk now: then the caller gets a short acknowledgement key to show instead.
   */
  start(npcId: NpcId, dialogueId: DialogueId, options: { readonly resume?: boolean } = {}): DialogueStartResult {
    if (this.active) {
      return this.active.npcId === npcId && this.active.graph.id === dialogueId
        ? { ok: true, resumed: true }
        : { ok: false, reason: 'busy_conversation' };
    }
    const graph = this.graphs.get(dialogueId);
    if (!graph) return { ok: false, reason: 'unknown_dialogue' };
    const availability = this.world.availability(npcId);
    if (availability !== 'available') {
      // Greeting a busy or private NPC is always safe: a brief acknowledgement, no effects, no cover change.
      const deferKey = DEFER_KEYS[availability];
      this.events.emit('deferred', { npcId, availability, deferKey });
      return { ok: false, reason: 'deferred', deferKey };
    }
    const declined = this.world.declines?.(npcId) ?? null;
    if (declined) {
      // Still a safe, brief acknowledgement: no effects, nothing recorded, no cover change.
      this.events.emit('deferred', { npcId, availability, deferKey: declined });
      return { ok: false, reason: 'deferred', deferKey: declined };
    }
    const saved = options.resume === false ? undefined : this.resume.get(this.resumeKey(npcId, dialogueId));
    const resumed = saved !== undefined && this.node(dialogueId, saved) !== undefined;
    // Familiarity is captured before this meeting is counted: a first greeting must not read as a return visit.
    const familiarityAtStart = this.social.familiarity(npcId);
    this.active = { npcId, graph, nodeId: resumed ? saved : graph.entryNodeId, familiarityAtStart, reaction: null };
    this.resume.delete(this.resumeKey(npcId, dialogueId));
    // One new meeting counts towards familiarity at most once; continuing an interrupted talk only updates the time.
    this.social.noteConversation(npcId, this.world.atSeconds(), { resumed });
    this.events.emit('started', { npcId, dialogueId, resumed });
    this.emitChanged();
    return { ok: true, resumed };
  }

  /**
   * Takes a visible choice. Effects run once per (NPC, choice); revisiting a choice still navigates.
   * Returns false for a choice that is not currently visible (so a stale button press does nothing).
   */
  choose(choiceId: ChoiceId): boolean {
    const a = this.active;
    if (!a) return false;
    if (a.reaction?.end) {
      // Only the way out is offered while the person is cutting the conversation short.
      if (choiceId !== REACTION_LEAVE_CHOICE_ID) return false;
      this.finish('withdrew', false);
      return true;
    }
    const node = this.node(a.graph.id, a.nodeId);
    if (!node || !this.visibleChoices(a.npcId, node).some((c) => c.id === choiceId)) return false;
    const choice = node.choices.find((c) => c.id === choiceId)!;
    a.reaction = null; // A previous reaction applied to the previous line only.

    this.events.emit('chose', { npcId: a.npcId, choiceId, intent: choice.intent });
    const firstTime = !this.hasTaken(a.npcId, choiceId);
    this.markTaken(a.npcId, choiceId);
    const heldKnowledge = this.applyEffects(a.npcId, choice, firstTime);

    const discloses = (choice.effects ?? []).some((e) => e.kind === 'disclose');
    const next = discloses && !heldKnowledge && choice.withheldNext !== undefined ? choice.withheldNext : choice.next;
    // A reaction raised while applying effects is shown even when the choice would have ended the conversation.
    if (a.reaction && (next === DIALOGUE_EXIT || !this.node(a.graph.id, next))) {
      this.emitChanged();
      return true;
    }
    if (next === DIALOGUE_EXIT || !this.node(a.graph.id, next)) {
      this.finish('completed', true);
      return true;
    }
    a.nodeId = next;
    this.emitChanged();
    return true;
  }

  /** Closes the conversation from outside (walk away, NPC leaves, reset ...). Remembers where to resume. */
  cancel(reason: Exclude<DialogueEndReason, 'completed'> = 'user'): void {
    this.finish(reason, false);
  }

  /**
   * Call once per frame (cheap). Closes the conversation when the NPC can no longer talk, and re-announces the
   * node when the visible choices changed because the world moved on.
   */
  update(): void {
    const a = this.active;
    if (!a) return;
    const availability = this.world.availability(a.npcId);
    // 'busy' (a group is walking, a hold is refreshing) does not interrupt; leaving or going private does.
    if (availability === 'away' || availability === 'gone' || availability === 'private') {
      this.finish('npc_unavailable', false);
      return;
    }
    const key = this.viewKey();
    if (key !== this.lastViewKey) this.emitChanged();
  }

  /** New run: no conversation, no trust, no memory. */
  reset(): void {
    if (this.active) this.finish('reset', false);
    this.trust.clear();
    this.social.reset();
    this.resume.clear();
    this.deduper = new EventDeduper();
    this.lastViewKey = '';
  }

  snapshot(): DialogueSnapshot {
    return {
      trust: Object.fromEntries(this.trust),
      social: this.social.snapshot(),
      resume: Object.fromEntries(this.resume),
      processedEventIds: this.deduper.ids(),
    };
  }

  /** Restores remembered state only (never an open conversation). Unknown or malformed entries are dropped. */
  restore(s: DialogueSnapshot | undefined): void {
    this.reset();
    if (!s || typeof s !== 'object') return;
    for (const [id, v] of Object.entries(s.trust ?? {})) {
      if (typeof v === 'number' && Number.isFinite(v) && this.trust.size < MAX_NPC_MEMORY) this.trust.set(id, this.clampTrust(v));
    }
    if (s.social) {
      this.social.restore(s.social);
    } else {
      // Legacy snapshots kept only the choices taken; fold them into social memory.
      const legacy = new SocialMemory();
      for (const [id, ids] of Object.entries(s.taken ?? {})) {
        if (!Array.isArray(ids)) continue;
        for (const choiceId of ids.filter((x): x is string => typeof x === 'string').slice(0, MAX_TAKEN_PER_NPC)) legacy.noteTopic(id, choiceId);
      }
      this.social.restore(legacy.snapshot());
    }
    for (const [k, v] of Object.entries(s.resume ?? {})) if (typeof v === 'string') this.resume.set(k, v);
    this.deduper = new EventDeduper((s.processedEventIds ?? []).filter((x): x is string => typeof x === 'string'));
  }

  dispose(): void {
    this.active = null;
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private lastViewKey = '';

  private node(dialogueId: DialogueId, nodeId: DialogueNodeId): DialogueNode | undefined {
    return this.nodeIndex.get(dialogueId)?.get(nodeId);
  }

  private resumeKey(npcId: NpcId, dialogueId: DialogueId): string {
    return `${npcId}|${dialogueId}`;
  }

  private viewKey(): string {
    const v = this.view();
    return v ? `${v.nodeId}:${v.lineKey}:${v.choices.map((c) => c.id).join(',')}` : '';
  }

  private emitChanged(): void {
    const view = this.view();
    this.lastViewKey = this.viewKey();
    if (view) this.events.emit('changed', { view });
  }

  private finish(reason: DialogueEndReason, completed: boolean): void {
    const a = this.active;
    if (!a) return;
    this.active = null; // Lock released first so a listener may start another conversation.
    const resumable = !completed && reason !== 'reset' && reason !== 'withdrew' && a.nodeId !== a.graph.entryNodeId;
    if (resumable) this.resume.set(this.resumeKey(a.npcId, a.graph.id), a.nodeId);
    this.lastViewKey = '';
    this.events.emit('ended', { npcId: a.npcId, dialogueId: a.graph.id, reason: completed ? 'completed' : reason });
  }

  private markTaken(npcId: NpcId, choiceId: ChoiceId): void {
    this.social.noteTopic(npcId, choiceId);
  }

  /**
   * The line shown for a node: the first authored variant whose conditions hold, else the node's fallback line.
   * Variants are flavour only, so this can never change which choices are offered.
   */
  private lineKeyFor(npcId: NpcId, node: DialogueNode): TextKey {
    for (const variant of node.lineVariants ?? []) {
      if ((variant.conditions ?? []).every((cond) => this.holds(npcId, cond))) return variant.textKey;
    }
    return node.lineKey;
  }

  private clampTrust(v: number): number {
    return Math.max(-this.trustLimit, Math.min(this.trustLimit, v));
  }

  /**
   * Applies a choice's effects once. Returns whether the NPC actually held any knowledge the choice discloses
   * (used for routing; true when there is nothing to disclose).
   */
  private applyEffects(npcId: NpcId, choice: DialogueChoice, firstTime: boolean): boolean {
    let heldAny = false;
    let hasDisclose = false;
    (choice.effects ?? []).forEach((e, i) => {
      switch (e.kind) {
        case 'disclose': {
          hasDisclose = true;
          if (!this.world.knows(npcId, e.knowledgeId)) return; // Nothing to reveal: the NPC does not know it.
          heldAny = true;
          const eventId = domainEventId('knowledge_disclosed', npcId, e.knowledgeId);
          if (!this.deduper.accept(eventId)) return;
          this.events.emit('domain', {
            event: { type: 'knowledge_disclosed', npcId, knowledgeId: e.knowledgeId, eventId, atSeconds: this.world.atSeconds(), scenarioRevision: this.world.scenarioRevision() },
          });
          return;
        }
        case 'trust': {
          if (!firstTime || !this.deduper.accept(`dialogue_trust:${npcId}:${choice.id}:${i}`)) return;
          const step = Math.max(-this.maxTrustStep, Math.min(this.maxTrustStep, e.delta));
          const before = this.trustOf(npcId);
          const value = this.clampTrust(before + step);
          this.trust.set(npcId, value);
          if (value !== before) this.events.emit('trustChanged', { npcId, value, delta: value - before });
          return;
        }
        case 'cover_signal': {
          // Defence in depth: validated content cannot do this, but a bad graph still must not cost cover.
          if (COVER_SAFE_INTENTS.includes(choice.intent)) return;
          const eventId = domainEventId('cover_signal', npcId, choice.id);
          if (!this.deduper.accept(eventId)) return;
          this.events.emit('domain', {
            event: { type: 'cover_signal', npcId, choiceId: choice.id, weight: e.weight, eventId, atSeconds: this.world.atSeconds(), scenarioRevision: this.world.scenarioRevision() },
          });
          return;
        }
        case 'set_objective': {
          const eventId = `dialogue_objective:${npcId}:${choice.id}:${i}`;
          if (!this.deduper.accept(eventId)) return;
          this.events.emit('objectiveRequested', { eventId, objectiveId: e.objectiveId, status: e.status });
          return;
        }
      }
    });
    return hasDisclose ? heldAny : true;
  }

  /**
   * A choice is shown when all its conditions hold. Used investigative/sensitive choices that already did their
   * work are not offered again (the topic is closed) unless that would leave the player with nothing to pick.
   */
  private visibleChoices(npcId: NpcId, node: DialogueNode): DialogueChoiceView[] {
    const conditionOk = node.choices.filter((c) => this.isVisible(npcId, c));
    const open = conditionOk.filter((c) => !this.isClosedTopic(npcId, c));
    const chosen = open.length > 0 ? open : conditionOk;
    return chosen.map((c) => ({ id: c.id, textKey: c.textKey, intent: c.intent }));
  }

  private isClosedTopic(npcId: NpcId, c: DialogueChoice): boolean {
    return (c.intent === 'investigation' || c.intent === 'sensitive_disclosure') && (c.effects?.length ?? 0) > 0 && this.hasTaken(npcId, c.id);
  }

  private isVisible(npcId: NpcId, c: DialogueChoice): boolean {
    return (c.conditions ?? []).every((cond) => this.holds(npcId, cond));
  }

  private holds(npcId: NpcId, c: DialogueCondition): boolean {
    switch (c.kind) {
      case 'npc_knows':
        return this.world.knows(npcId, c.knowledgeId);
      case 'evidence_at_least':
        return this.world.evidenceAtLeast(c.claimId, c.status);
      case 'objective_is': {
        const s = this.world.objectiveStatus(c.objectiveId);
        return s !== undefined && c.statuses.includes(s);
      }
      case 'trust_at_least':
        return this.trustOf(npcId) >= c.value;
      case 'clock_after':
        return this.world.clockMinutes() >= c.minutes;
      case 'personality_is': {
        const p = this.world.personality(npcId);
        return p !== undefined && c.personalityIds.includes(p);
      }
      case 'role_is': {
        const r = this.world.role(npcId);
        return r !== undefined && c.roleIds.includes(r);
      }
      case 'queue_is':
        return c.states.includes(this.world.queueState());
      case 'familiarity_at_least':
        return (this.active?.familiarityAtStart ?? this.social.familiarity(npcId)) >= c.value;
      case 'mood_at_most':
        return (MOOD_RANK.get(this.world.mood()) ?? 0) <= (MOOD_RANK.get(c.mood) ?? 0);
      case 'choice_taken':
        return this.hasTaken(npcId, c.choiceId);
      case 'not':
        return !this.holds(npcId, c.condition);
    }
  }
}
