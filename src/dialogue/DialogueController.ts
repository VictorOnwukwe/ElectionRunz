import type { NpcAvailability, NpcId } from '../investigation/contracts';
import type { DialogueEngine, DialogueStartResult } from './DialogueEngine';
import { BASIC_DIALOGUE_ID } from './dialogueContent';

/** The little the controller needs to know about an NPC's body in the world. */
export interface DialogueBody {
  readonly x: number;
  readonly z: number;
  /** Freeze the person in place for at most `seconds` (self-expiring). */
  hold(seconds: number, label: string): void;
  releaseHold(): void;
}

export interface DialogueControllerOptions {
  readonly engine: DialogueEngine;
  /** Resolves a logical NPC to its current body, or null for people without one (e.g. officials at a desk). */
  readonly bodyOf: (npcId: NpcId) => DialogueBody | null;
  /** Logical NPCs that currently have a body, for "nearest person" lookups. */
  readonly candidates: () => readonly NpcId[];
  /** False while something else (a card, the tutorial, another conversation) owns the player's attention. */
  readonly canStart: () => boolean;
  /** Current availability, so a person who is voting in private is never offered a chat prompt. */
  readonly availabilityOf?: (npcId: NpcId) => NpcAvailability;
  /** An extra, visible-only filter (e.g. do not offer talk to someone walking past). */
  readonly canTalkTo?: (npcId: NpcId) => boolean;
  /** Walking farther than this from the person closes the conversation. */
  readonly leaveDistance?: number;
  /** How long one hold lasts before it must be refreshed; keeps a stranded hold from ever lasting. */
  readonly holdSeconds?: number;
}

export interface TalkTarget {
  readonly npcId: NpcId;
  readonly x: number;
  readonly z: number;
}

/**
 * Game-side adapter around the dialogue engine. It adds the physical parts the engine knows nothing about:
 * the player must be close enough, the person pauses while they talk (a bounded, self-expiring hold, released
 * on every way out), and walking away ends the talk. It never moves the person and never touches the voter
 * lifecycle or queue: the hold is the same bounded pause the rest of the game already uses.
 */
export class DialogueController {
  private heldBody: DialogueBody | null = null;
  private readonly leaveDistance: number;
  private readonly holdSeconds: number;
  private readonly unsubscribe: () => void;

  constructor(private readonly options: DialogueControllerOptions) {
    this.leaveDistance = options.leaveDistance ?? 4.5;
    this.holdSeconds = options.holdSeconds ?? 2;
    this.unsubscribe = options.engine.events.on('ended', () => this.release());
  }

  /** The player cannot walk while a conversation is open; looking around stays free. */
  get isControlLocked(): boolean {
    return this.options.engine.isActive;
  }

  /** Starts a conversation with a specific person (the common entry point for interaction points). */
  talkTo(npcId: NpcId, dialogueId: string = BASIC_DIALOGUE_ID, resume = true): DialogueStartResult | { ok: false; reason: 'not_allowed' } {
    if (!this.options.canStart()) return { ok: false, reason: 'not_allowed' };
    const result = this.options.engine.start(npcId, dialogueId, { resume });
    if (result.ok) this.acquire(npcId);
    return result;
  }

  /** Dev/test helper and future "talk" prompt: the closest person with a body within `maxDistance` of the player. */
  nearestNpc(px: number, pz: number, maxDistance = 3): NpcId | null {
    let best: NpcId | null = null;
    let bestSq = maxDistance * maxDistance;
    for (const id of this.options.candidates()) {
      const b = this.options.bodyOf(id);
      if (!b) continue;
      const d = (b.x - px) ** 2 + (b.z - pz) ** 2;
      if (d <= bestSq) {
        best = id;
        bestSq = d;
      }
    }
    return best;
  }

  /**
   * The person the universal Talk prompt should offer: nearest body in range that is not private, away or gone,
   * and that the game's visible filter accepts. Busy people are included on purpose: greeting them is safe and
   * they answer with a short deferral. Returns null when nobody is close enough.
   */
  talkTarget(px: number, pz: number, maxDistance = 2.2): TalkTarget | null {
    let best: TalkTarget | null = null;
    let bestSq = maxDistance * maxDistance;
    for (const id of this.options.candidates()) {
      if (this.options.canTalkTo && !this.options.canTalkTo(id)) continue;
      const availability = this.options.availabilityOf?.(id);
      if (availability === 'private' || availability === 'away' || availability === 'gone') continue;
      const b = this.options.bodyOf(id);
      if (!b) continue;
      const d = (b.x - px) ** 2 + (b.z - pz) ** 2;
      if (d <= bestSq) {
        best = { npcId: id, x: b.x, z: b.z };
        bestSq = d;
      }
    }
    return best;
  }

  /** Once per frame: engine checks, walk-away, and a refreshed hold. Cheap when nothing is open. */
  update(px: number, pz: number): void {
    const engine = this.options.engine;
    if (!engine.isActive) return;
    engine.update();
    const npcId = engine.activeNpcId;
    if (!npcId) return;
    const body = this.options.bodyOf(npcId);
    if (!body) return;
    if ((body.x - px) ** 2 + (body.z - pz) ** 2 > this.leaveDistance ** 2) {
      engine.cancel('walked_away');
      return;
    }
    body.hold(this.holdSeconds, 'conversation');
  }

  /** Releases any hold and closes an open conversation. Safe to call at any time (reset, act change). */
  reset(): void {
    this.options.engine.reset();
    this.release();
  }

  dispose(): void {
    this.unsubscribe();
    this.release();
  }

  private acquire(npcId: NpcId): void {
    this.release();
    const body = this.options.bodyOf(npcId);
    if (!body) return;
    this.heldBody = body;
    body.hold(this.holdSeconds, 'conversation');
  }

  private release(): void {
    this.heldBody?.releaseHold();
    this.heldBody = null;
  }
}
