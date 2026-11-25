import { TypedEmitter } from '../../core/TypedEmitter';
import type { OfficialService } from '../officials/OfficialService';

/**
 * not_started: nothing has happened (or the sequence was cancelled/reset).
 * in_progress: the short verification is running.
 * success:     verified and stored. Stays here for the rest of the run.
 * failed:      verification did not complete. Only reachable through the debug
 *              controls; the normal flow always succeeds.
 */
export type AccreditationStatus = 'not_started' | 'in_progress' | 'success' | 'failed';

export type BeginResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'not_eligible' | 'already_in_progress' | 'already_accredited' };

export type AbortReason = 'preconditions_lost';

export interface AccreditationSettings {
  /** How long the verification runs, in seconds. */
  readonly verifySeconds: number;
  /** After success, how long the result stays on screen before the panel closes and control returns. */
  readonly successHoldSeconds: number;
}

export interface AccreditationEvents {
  started: Record<string, never>;
  succeeded: Record<string, never>;
  failed: Record<string, never>;
  /** The sequence was abandoned without a result (the player was no longer eligible). */
  aborted: { readonly reason: AbortReason };
  /** The panel has closed and control is back with the player: after success, or after a failure was dismissed. */
  closed: { readonly outcome: 'success' | 'dismissed' };
  reset: Record<string, never>;
  changed: Record<string, never>;
}

/**
 * The simplified accreditation sequence: one short, fictional verification that
 * must happen before a ballot can be received. It carries no voter data and
 * imitates no real device; it is just a timed state machine.
 *
 * It owns the *sequence* (state, progress, the movement lock). The *fact* of
 * being accredited, the act-phase change and releasing the player from the
 * queue stay with `OfficialService.accreditPlayer()`, which this calls exactly
 * once, at the moment of success. Eligibility comes only from `OfficialService`,
 * so the rules live in one place.
 *
 * Time moves only through `update(dt)`, so a run is reproducible.
 */
export class AccreditationService {
  readonly events = new TypedEmitter<AccreditationEvents>();

  private _status: AccreditationStatus = 'not_started';
  private elapsed = 0;
  private holdLeft = 0;
  private failNext = false;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly officials: OfficialService,
    private readonly settings: AccreditationSettings,
  ) {
    if (!(settings.verifySeconds > 0) || !(settings.successHoldSeconds >= 0)) {
      throw new Error('Accreditation settings must have verifySeconds > 0 and successHoldSeconds >= 0');
    }
    // Whoever resets the officials (an Act 1 reset, a debug reset) resets this too.
    this.unsubscribe.push(officials.events.on('reset', () => this.reset()));
  }

  get status(): AccreditationStatus {
    return this._status;
  }

  /** 0..1. Meaningful while in progress; 1 after success. */
  get progress(): number {
    if (this._status === 'success') return 1;
    if (this._status !== 'in_progress') return 0;
    return Math.min(1, this.elapsed / this.settings.verifySeconds);
  }

  /** True while the panel is up: movement and other interactions are paused. */
  get isControlLocked(): boolean {
    return this._status === 'in_progress' || this._status === 'failed' || (this._status === 'success' && this.holdLeft > 0);
  }

  /** True if a debug failure is armed for the next run. */
  get failureArmed(): boolean {
    return this.failNext;
  }

  /** May the player start accreditation right now? Used to gate the interaction prompt. */
  get canBegin(): boolean {
    return this._status !== 'in_progress' && this._status !== 'success' && this.officials.isAccreditationEligible();
  }

  // ---- commands ----------------------------------------------------------

  /** Starts the sequence. Repeated calls, or calls without the preconditions, change nothing. */
  begin(): BeginResult {
    if (this._status === 'in_progress') return { ok: false, reason: 'already_in_progress' };
    if (this._status === 'success' || this.officials.isAccredited) return { ok: false, reason: 'already_accredited' };
    if (!this.officials.isAccreditationEligible()) return { ok: false, reason: 'not_eligible' };

    this._status = 'in_progress';
    this.elapsed = 0;
    this.holdLeft = 0;
    this.events.emit('started', {});
    this.events.emit('changed', {});
    return { ok: true };
  }

  update(dt: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;

    if (this._status === 'in_progress') {
      // The preconditions must hold for the whole run, not just at the start.
      if (!this.officials.isAccreditationEligible()) {
        this.abort('preconditions_lost');
        return;
      }
      this.elapsed += dt;
      if (this.elapsed >= this.settings.verifySeconds) this.finish();
      return;
    }

    if (this._status === 'success' && this.holdLeft > 0) {
      this.holdLeft -= dt;
      if (this.holdLeft <= 0) {
        this.holdLeft = 0;
        this.events.emit('closed', { outcome: 'success' });
        this.events.emit('changed', {});
      }
    }
  }

  /** Closes a failure panel and lets the player try again later. */
  dismiss(): boolean {
    if (this._status !== 'failed') return false;
    this._status = 'not_started';
    this.events.emit('closed', { outcome: 'dismissed' });
    this.events.emit('changed', {});
    return true;
  }

  /** Back to not_started, cancelling any run in progress. Does not touch the officials. */
  reset(): void {
    this._status = 'not_started';
    this.elapsed = 0;
    this.holdLeft = 0;
    this.failNext = false;
    this.events.emit('reset', {});
    this.events.emit('changed', {});
  }

  // ---- debug controls ----------------------------------------------------

  /** Completes the run now (starting one first if the player is eligible). */
  debugForceSuccess(): boolean {
    this.failNext = false;
    if (this._status === 'failed') this._status = 'not_started';
    if (this._status === 'not_started' && !this.begin().ok) return false;
    if (!this.is('in_progress')) return false;
    this.finish();
    return this.is('success');
  }

  /** Fails the run in progress now; with none running, arms a failure for the next run. */
  debugForceFailure(): void {
    if (this._status === 'in_progress') {
      this.fail();
      return;
    }
    this.failNext = true;
    this.events.emit('changed', {});
  }

  /**
   * Clears accreditation (and the ballot, which depends on it) so the sequence
   * can be run again. Only allowed while the act is still at queue or
   * accreditation; later than that the run has moved on, and the Act 1 reset
   * is the way back. Returns whether it did anything.
   */
  debugResetAccreditation(canRewind: boolean): boolean {
    if (!canRewind) return false;
    this.officials.reset(); // resets this service too, through the listener above
    return true;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.events.clear();
  }

  // ---- internals ---------------------------------------------------------

  /** Status check that TypeScript cannot narrow away across calls that change it. */
  private is(status: AccreditationStatus): boolean {
    return this._status === status;
  }

  private finish(): void {
    if (this.failNext) {
      this.failNext = false;
      this.fail();
      return;
    }
    // Stores the accreditation, moves the act on and releases the player from the line.
    if (!this.officials.accreditPlayer()) {
      this.abort('preconditions_lost');
      return;
    }
    this._status = 'success';
    this.elapsed = this.settings.verifySeconds;
    this.holdLeft = this.settings.successHoldSeconds;
    this.events.emit('succeeded', {});
    this.events.emit('changed', {});
    if (this.holdLeft === 0) this.events.emit('closed', { outcome: 'success' });
  }

  private fail(): void {
    this._status = 'failed';
    this.events.emit('failed', {});
    this.events.emit('changed', {});
  }

  private abort(reason: AbortReason): void {
    this._status = 'not_started';
    this.elapsed = 0;
    this.events.emit('aborted', { reason });
    this.events.emit('changed', {});
  }
}
