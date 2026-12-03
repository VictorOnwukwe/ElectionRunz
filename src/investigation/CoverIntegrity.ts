import { TypedEmitter } from '../core/TypedEmitter';
import { COVER_SAFE_INTENTS, type Allegiance, type InvestigationDomainEvent, type NpcId } from './contracts';
import { EventDeduper } from './investigationRules';

/**
 * Hidden Cover Integrity (Prompt 43): how exposed the player's investigation is.
 *
 * One bounded number (exposure 0-100) with three explicit states and hysteresis:
 *   undetected  --(>= suspicionAt)-->  suspicion_raised  --(>= exposedAt)-->  exposed (sticky for the run)
 *   suspicion_raised drops back to undetected only below `clearBelow`, so a slow decay cannot make it flicker.
 *
 * The only input is the dialogue engine's `cover_signal` domain event, which content can attach only to
 * investigative or sensitive choices (the validator and the engine both refuse it on greetings, small talk and
 * ordinary polling questions). A signal moves cover only when the person asked is a hidden fictional antagonist in
 * the running scenario: approaching, walking past, greeting or asking anyone else about the line costs nothing, and
 * an innocent person's unfriendly personality is not an input at all. Each (person, choice) counts once.
 *
 * Crossing into `exposed` asks the scenario owner for its one authored revision; cover never applies it.
 * Nothing here reaches player UI: the player only sees the antagonist's reaction. Values are debug-only.
 */

export type CoverState = 'undetected' | 'suspicion_raised' | 'exposed';
export const COVER_STATES: readonly CoverState[] = ['undetected', 'suspicion_raised', 'exposed'];

export interface CoverPolicy {
  readonly max: number;
  /** Exposure added per unit of authored `cover_signal` weight (before the difficulty scale). */
  readonly pointsPerWeight: number;
  readonly suspicionAt: number;
  /** Suspicion clears only below this (hysteresis). */
  readonly clearBelow: number;
  readonly exposedAt: number;
  /** Exposure that fades per fictional minute while not exposed (a single slip is forgotten slowly). */
  readonly decayPerMinute: number;
}

/**
 * Tuned so that one investigative question (weight 1) never raises suspicion on its own, one sensitive disclosure
 * (weight 3) exposes the investigation on Medium and Hard, and Easy needs both mistakes.
 */
export const DEFAULT_COVER_POLICY: CoverPolicy = { max: 100, pointsPerWeight: 25, suspicionAt: 35, clearBelow: 15, exposedAt: 70, decayPerMinute: 1 };

export type CoverCueClarity = 'clear' | 'standard' | 'subtle';

export interface CoverWorld {
  /** Hidden: the person's allegiance in the running scenario variant (null when not part of the scenario). */
  allegianceOf(npcId: NpcId): Allegiance | null;
  atSeconds(): number;
  /** Difficulty: how far a mistake moves cover and how plainly the reaction reads. Never whether greeting is safe. */
  signalScale(): number;
  cueClarity(): CoverCueClarity;
}

/** What the player sees: a guarded answer, or the person cutting the conversation short. */
export interface CoverReaction {
  readonly npcId: NpcId;
  readonly choiceId: string;
  readonly kind: 'guarded' | 'withdraw';
  readonly clarity: CoverCueClarity;
  /** Localized line shown in place of the person's answer. */
  readonly lineKey: string;
}

export interface CoverEvents {
  changed: { readonly state: CoverState; readonly previous: CoverState; readonly exposure: number };
  reaction: { readonly reaction: CoverReaction };
  /** Crossed into `exposed` (once per run): the scenario owner may apply its one authored revision. */
  exposed: { readonly atSeconds: number; readonly byNpcId: NpcId };
}

export interface CoverSnapshot {
  readonly version: 1;
  readonly exposure: number;
  readonly state: CoverState;
  readonly exposedAtSeconds: number | null;
  /** People who cut the player off: they avoid further talk this run. */
  readonly withdrawn: readonly NpcId[];
  readonly processedEventIds: readonly string[];
  readonly lastSeconds: number;
}

/** Bounded dev-only trail of what happened (never shown in production). */
export interface CoverLogEntry {
  readonly atSeconds: number;
  readonly text: string;
}

const MAX_LOG = 16;
const MAX_WITHDRAWN = 16;

export function isCoverSnapshot(v: unknown): v is CoverSnapshot {
  if (!v || typeof v !== 'object') return false;
  const s = v as Record<string, unknown>;
  return (
    s.version === 1 &&
    typeof s.exposure === 'number' &&
    Number.isFinite(s.exposure) &&
    COVER_STATES.includes(s.state as CoverState) &&
    (s.exposedAtSeconds === null || (typeof s.exposedAtSeconds === 'number' && Number.isFinite(s.exposedAtSeconds))) &&
    Array.isArray(s.withdrawn) &&
    Array.isArray(s.processedEventIds) &&
    typeof s.lastSeconds === 'number' &&
    Number.isFinite(s.lastSeconds)
  );
}

export class CoverIntegrity {
  readonly events = new TypedEmitter<CoverEvents>();

  private exposureValue = 0;
  private stateValue: CoverState = 'undetected';
  private exposedAt: number | null = null;
  private withdrawnIds = new Set<NpcId>();
  private deduper = new EventDeduper();
  private lastSeconds = 0;
  private readonly logEntries: CoverLogEntry[] = [];

  constructor(
    private readonly world: CoverWorld,
    private readonly policy: CoverPolicy = DEFAULT_COVER_POLICY,
  ) {}

  // ------------------------------------------------------------------ reading (debug and owners only)

  get state(): CoverState {
    return this.stateValue;
  }

  get exposure(): number {
    return this.exposureValue;
  }

  get exposedAtSeconds(): number | null {
    return this.exposedAt;
  }

  /** The person cut the player off earlier: they decline further talk (a brief acknowledgement, never a lock). */
  hasWithdrawn(npcId: NpcId): boolean {
    return this.withdrawnIds.has(npcId);
  }

  /** Everyone who cut the player off this run (the population owner keeps them away after a reload). */
  get withdrawn(): readonly NpcId[] {
    return [...this.withdrawnIds];
  }

  get log(): readonly CoverLogEntry[] {
    return this.logEntries;
  }

  // ------------------------------------------------------------------ input

  /**
   * One dialogue domain event. Returns the reaction to show, or null when nothing happens (not a cover signal, a
   * repeat, a cover-safe choice, or a person who is not a hidden antagonist).
   */
  handleSignal(event: InvestigationDomainEvent, intent?: string): CoverReaction | null {
    if (event.type !== 'cover_signal') return null;
    // Defence in depth: content and engine already refuse this, but a safe intent must never cost cover.
    if (intent !== undefined && (COVER_SAFE_INTENTS as readonly string[]).includes(intent)) return null;
    if (!this.deduper.accept(event.eventId)) return null;
    if (this.world.allegianceOf(event.npcId) !== 'fictional_antagonist') {
      this.note(event.atSeconds, `signal ${event.choiceId} to ${event.npcId}: not an antagonist, no change`);
      return null;
    }
    this.decayTo(event.atSeconds);
    const weight = Math.max(0, Math.min(4, event.weight));
    const points = weight * this.policy.pointsPerWeight * Math.max(0, this.world.signalScale());
    const previous = this.stateValue;
    this.exposureValue = Math.min(this.policy.max, this.exposureValue + points);
    const next = this.deriveState(previous);
    const crossed = next === 'exposed' && previous !== 'exposed';
    const clarity = this.world.cueClarity();
    const kind = crossed ? 'withdraw' : 'guarded';
    const reaction: CoverReaction = { npcId: event.npcId, choiceId: event.choiceId, kind, clarity, lineKey: `dialogue.cover.${kind}.${clarity}` };
    if (kind === 'withdraw' && this.withdrawnIds.size < MAX_WITHDRAWN) this.withdrawnIds.add(event.npcId);
    this.note(event.atSeconds, `signal ${event.choiceId} (w${weight}) to antagonist ${event.npcId}: +${points.toFixed(0)} -> ${this.exposureValue.toFixed(0)} ${next}`);
    this.events.emit('reaction', { reaction });
    if (crossed) {
      this.exposedAt = event.atSeconds;
      this.stateValue = next;
      this.events.emit('exposed', { atSeconds: event.atSeconds, byNpcId: event.npcId });
    }
    this.setState(next, previous);
    return reaction;
  }

  /** Low-frequency tick (about once a second): slow decay while not exposed. */
  update(): void {
    const previous = this.stateValue;
    this.decayTo(this.world.atSeconds());
    this.setState(this.deriveState(previous), previous);
  }

  // ------------------------------------------------------------------ lifecycle

  reset(): void {
    this.exposureValue = 0;
    this.stateValue = 'undetected';
    this.exposedAt = null;
    this.withdrawnIds.clear();
    this.deduper = new EventDeduper();
    this.lastSeconds = 0;
    this.logEntries.length = 0;
  }

  snapshot(): CoverSnapshot {
    return {
      version: 1,
      exposure: Math.round(this.exposureValue * 100) / 100,
      state: this.stateValue,
      exposedAtSeconds: this.exposedAt,
      withdrawn: [...this.withdrawnIds],
      processedEventIds: this.deduper.ids(),
      lastSeconds: this.lastSeconds,
    };
  }

  /** Restores exactly (no reroll, no repeated penalty: processed signals stay processed). Malformed input resets. */
  restore(s: unknown): boolean {
    this.reset();
    if (!isCoverSnapshot(s)) return false;
    this.exposureValue = Math.max(0, Math.min(this.policy.max, s.exposure));
    this.stateValue = s.state;
    this.exposedAt = s.state === 'exposed' ? (s.exposedAtSeconds ?? s.lastSeconds) : null;
    for (const id of s.withdrawn) if (typeof id === 'string' && this.withdrawnIds.size < MAX_WITHDRAWN) this.withdrawnIds.add(id);
    this.deduper = new EventDeduper(s.processedEventIds.filter((x): x is string => typeof x === 'string'));
    this.lastSeconds = Math.max(0, s.lastSeconds);
    return true;
  }

  dispose(): void {
    this.events.clear();
  }

  // ---------------------------------------------------------------- internals

  private decayTo(atSeconds: number): void {
    const dt = Math.max(0, atSeconds - this.lastSeconds);
    this.lastSeconds = Math.max(this.lastSeconds, atSeconds);
    if (this.stateValue === 'exposed' || dt === 0) return;
    this.exposureValue = Math.max(0, this.exposureValue - (dt / 60) * this.policy.decayPerMinute);
  }

  private deriveState(previous: CoverState): CoverState {
    if (previous === 'exposed' || this.exposureValue >= this.policy.exposedAt) return 'exposed';
    if (this.exposureValue >= this.policy.suspicionAt) return 'suspicion_raised';
    if (previous === 'suspicion_raised' && this.exposureValue >= this.policy.clearBelow) return 'suspicion_raised';
    return 'undetected';
  }

  private setState(next: CoverState, previous: CoverState): void {
    this.stateValue = next;
    if (next !== previous) this.events.emit('changed', { state: next, previous, exposure: this.exposureValue });
  }

  private note(atSeconds: number, text: string): void {
    this.logEntries.push({ atSeconds, text });
    if (this.logEntries.length > MAX_LOG) this.logEntries.shift();
  }
}
