import { TypedEmitter } from '../../core/TypedEmitter';
import type { FictionalParty } from '../../core/config';
import type { OfficialService } from '../officials/OfficialService';

/**
 * idle:      no ballot selection is happening.
 * open:      the ballot is up; the player may pick, change their pick, or cancel.
 * confirmed: the choice is locked for the rest of this run.
 */
export type BallotSelectionStatus = 'idle' | 'open' | 'confirmed';

export type OpenResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'not_eligible' | 'already_open' | 'already_confirmed' };

/**
 * Events deliberately carry NO party information. Anything that listens (HUD,
 * messages, debug, future systems) learns only that something happened, never
 * what the player chose.
 */
export interface BallotSelectionEvents {
  opened: Record<string, never>;
  cancelled: Record<string, never>;
  confirmed: Record<string, never>;
  changed: Record<string, never>;
}

/**
 * The private "which fictional party do I mark" step.
 *
 * Separate from `OfficialService` on purpose: holding a ballot, having marked it,
 * and having deposited it are three different facts. This service owns only the
 * second one, and only in memory:
 *
 * - The pick exists only while the ballot is open, or after it is confirmed.
 * - Cancelling before confirmation erases it.
 * - A reset (new run) erases it.
 * - It is never written to storage, never logged, never sent in an event.
 * - It has no effect on anything else in the game; nothing reads it except the
 *   ballot UI (to show the current mark) and the later ballot-box step (to know
 *   that a mark exists).
 */
export class BallotSelection {
  readonly events = new TypedEmitter<BallotSelectionEvents>();

  private currentStatus: BallotSelectionStatus = 'idle';
  private pendingId: string | null = null;
  /** A choice was locked this run. The choice itself is not kept here: the official's ballot holds it until the deposit. */
  private locked = false;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly officials: OfficialService) {
    this.unsubscribe.push(
      officials.events.on('reset', () => this.reset()),
      // If the player somehow stops being allowed to vote while the ballot is up, close it unmarked.
      officials.events.on('changed', () => {
        if (this.currentStatus === 'open' && !this.officials.canVote()) this.cancel();
      }),
    );
  }

  get status(): BallotSelectionStatus {
    return this.currentStatus;
  }

  /** The ballot card is covering the screen; the player stands still while true. */
  get isControlLocked(): boolean {
    return this.currentStatus === 'open';
  }

  /** The choice has been made and cannot be changed this run. */
  get isLocked(): boolean {
    return this.currentStatus === 'confirmed';
  }

  /** Whether the voting booth can open the ballot right now. */
  get canOpen(): boolean {
    return this.currentStatus === 'idle' && this.officials.canVote() && !this.officials.hasSelectedVote;
  }

  /** The options printed on the player's ballot, in printed order. Empty without a ballot. */
  get parties(): readonly FictionalParty[] {
    return this.officials.ballot?.parties ?? [];
  }

  /**
   * The option currently marked, for the ballot UI only. Null when nothing is
   * marked, and after cancel/reset. Not for the HUD, messages, NPCs, or logging.
   */
  get markedId(): string | null {
    return this.currentStatus === 'open' ? this.pendingId : null;
  }

  /**
   * Whether the confirmed mark exists. The mark itself is intentionally not
   * readable here; the ballot-box step only needs to know that one is locked.
   */
  get hasLockedChoice(): boolean {
    return this.locked;
  }

  open(): OpenResult {
    if (this.currentStatus === 'open') return { ok: false, reason: 'already_open' };
    if (this.currentStatus === 'confirmed' || this.officials.hasSelectedVote) {
      return { ok: false, reason: 'already_confirmed' };
    }
    if (!this.officials.canVote()) return { ok: false, reason: 'not_eligible' };
    this.pendingId = null; // always starts with nothing marked: no default, no pre-selection
    this.currentStatus = 'open';
    this.events.emit('opened', {});
    this.events.emit('changed', {});
    return { ok: true };
  }

  /** Marks one option. Replaces any earlier mark. Unknown ids and calls outside `open` are ignored. */
  select(partyId: string): boolean {
    if (this.currentStatus !== 'open') return false;
    if (!this.parties.some((p) => p.id === partyId)) return false;
    this.pendingId = partyId;
    this.events.emit('changed', {});
    return true;
  }

  /** Locks the marked option for this run. Needs a mark. */
  confirm(): boolean {
    if (this.currentStatus !== 'open' || this.pendingId === null) return false;
    this.officials.markBallot(this.pendingId);
    this.locked = true;
    this.pendingId = null;
    this.currentStatus = 'confirmed';
    this.events.emit('confirmed', {});
    this.events.emit('changed', {});
    return true;
  }

  /** Closes the ballot before confirmation and erases any mark. No effect once confirmed. */
  cancel(): boolean {
    if (this.currentStatus !== 'open') return false;
    this.pendingId = null;
    this.currentStatus = 'idle';
    this.events.emit('cancelled', {});
    this.events.emit('changed', {});
    return true;
  }

  /** Restores confirmed voting booth state when resuming from a checkpoint. */
  restoreConfirmed(): void {
    this.pendingId = null;
    this.locked = true;
    this.currentStatus = 'confirmed';
    this.events.emit('changed', {});
  }

  /** A new run: forget everything. */
  reset(): void {
    this.pendingId = null;
    this.locked = false;
    this.currentStatus = 'idle';
    this.events.emit('changed', {});
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.pendingId = null;
    this.locked = false;
    this.events.clear();
  }
}
