import { TypedEmitter } from '../../core/TypedEmitter';
import type { ActStateMachine } from '../ActStateMachine';
import type { OfficialService } from '../officials/OfficialService';

/**
 * idle:       the vote has not been cast yet (or the run was reset).
 * confirming: the ballot is in the box and the "your vote has been cast" note is still up.
 * complete:   Act 1 is finished. Stays here for the rest of the run.
 */
export type Act1CompletionStatus = 'idle' | 'confirming' | 'complete';

export interface Act1CompletionSettings {
  /** Seconds the vote-cast confirmation stays up before Act 1 is marked complete. */
  readonly confirmationSeconds: number;
  /** Seconds the completion card stays up if the player does not dismiss it. */
  readonly messageSeconds: number;
}

export interface Act1CompletionEvents {
  /**
   * Fires once per session when Act 1 is complete: when the phase moves to `complete`, or when a run is
   * resumed already complete (then without the card). Carries no vote information.
   */
  completed: Record<string, never>;
  /** The completion card was closed (by the player or by timeout). */
  messageDismissed: Record<string, never>;
  changed: Record<string, never>;
}

/**
 * The end of Act 1: deposit confirmation -> `complete` phase -> short message -> free play.
 *
 * It only sequences. It never touches player control (the player keeps moving
 * and looking throughout), never starts Act 2, and knows nothing about any
 * party choice. Later systems detect completion by any of:
 * - `progress.is('act1_vote', 'complete')` / the `phaseChanged` event,
 * - this service's `completed` event, or
 * - `handoffReady`, which says Act 2 may be entered from here.
 *
 * Time moves only through `update(dt)`.
 */
export class Act1Completion {
  readonly events = new TypedEmitter<Act1CompletionEvents>();

  private currentStatus: Act1CompletionStatus = 'idle';
  private confirmElapsed = 0;
  private messageElapsed = 0;
  private showMessage = false;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    officials: OfficialService,
    private readonly progress: ActStateMachine,
    private readonly settings: Act1CompletionSettings,
  ) {
    this.unsubscribe.push(
      officials.events.on('voteCast', () => this.onVoteCast()),
      officials.events.on('reset', () => this.reset()),
      progress.events.on('reset', () => this.reset()),
      // Resuming from a checkpoint sets the phase directly, without a new voteCast. Pick up from there.
      progress.events.on('phaseChanged', (e) => {
        if (e.act !== 'act1_vote') return; // later acts reuse names such as 'complete'
        if (e.to === 'ballot_cast' && officials.hasVoted) this.onVoteCast();
        else if (e.to === 'complete') this.restoreComplete();
      }),
      // Being in any later act (e.g. resumed straight into Act 2) means Act 1 is done.
      progress.events.on('actChanged', ({ from }) => {
        if (from === 'act1_vote') this.restoreComplete();
      }),
    );
    // If the vote was somehow already cast when this is created, start from there.
    if (officials.hasVoted) this.onVoteCast();
  }

  get status(): Act1CompletionStatus {
    return this.currentStatus;
  }

  get isComplete(): boolean {
    return this.currentStatus === 'complete';
  }

  /** The completion card should be on screen. */
  get isMessageVisible(): boolean {
    return this.showMessage;
  }

  /**
   * The future Act 2 handoff point: true once Act 1 is complete and the state
   * machine would allow leaving it. Nothing here performs the handoff.
   */
  get handoffReady(): boolean {
    return this.currentStatus === 'complete' && this.progress.canTransitionToAct('act2_polling');
  }

  update(dt: number): void {
    if (this.currentStatus === 'confirming') {
      this.confirmElapsed += dt;
      if (this.confirmElapsed >= this.settings.confirmationSeconds) this.finish();
    } else if (this.showMessage) {
      this.messageElapsed += dt;
      if (this.messageElapsed >= this.settings.messageSeconds) this.dismissMessage();
    }
  }

  /** Closes the completion card. Safe to call at any time. */
  dismissMessage(): void {
    if (!this.showMessage) return;
    this.showMessage = false;
    this.events.emit('messageDismissed', {});
    this.events.emit('changed', {});
  }

  reset(): void {
    this.currentStatus = 'idle';
    this.confirmElapsed = 0;
    this.messageElapsed = 0;
    this.showMessage = false;
    this.events.emit('changed', {});
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.events.clear();
  }

  private onVoteCast(): void {
    // A second cast, or a cast after completion, does nothing: the run only completes once.
    if (this.currentStatus !== 'idle') return;
    this.currentStatus = 'confirming';
    this.confirmElapsed = 0;
    this.events.emit('changed', {});
  }

  /** The run was resumed at `complete`: mark it done (so the handoff is ready) without showing the card again. */
  private restoreComplete(): void {
    if (this.currentStatus === 'complete') {
      // Leaving Act 1 closes the card if it is still up; nothing else changes.
      if (!this.progress.is('act1_vote')) this.dismissMessage();
      return;
    }
    this.currentStatus = 'complete';
    this.confirmElapsed = 0;
    this.showMessage = false;
    this.events.emit('completed', {});
    this.events.emit('changed', {});
  }

  private finish(): void {
    if (this.currentStatus !== 'confirming') return;
    // Claim the status before anything can re-enter, so `completed` cannot fire twice.
    this.currentStatus = 'complete';
    if (this.progress.is('act1_vote', 'ballot_cast')) this.progress.transitionToPhase('complete');
    this.showMessage = true;
    this.messageElapsed = 0;
    this.events.emit('completed', {});
    this.events.emit('changed', {});
  }
}
