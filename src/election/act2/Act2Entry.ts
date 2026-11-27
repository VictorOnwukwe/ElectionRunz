import { TypedEmitter } from '../../core/TypedEmitter';
import type { ActStateMachine } from '../ActStateMachine';
import type { Act1Completion } from '../completion/Act1Completion';

export interface Act2EntryEvents {
  /** Act 2 has begun: started live, or entered by resuming a run that was already in Act 2. */
  started: Record<string, never>;
}

/**
 * Starts Act 2 at the right moment: once Act 1 is complete and its completion card has closed
 * (the player tapped OK, or it timed out). A run resumed at Act 1 `complete` has no card, so it
 * starts straight away.
 *
 * This only moves the act. It never touches the world: the player, voters, officials, queue,
 * population, difficulty and civic metric carry on exactly as they were. Holds no state of its own,
 * so a reset needs nothing here; the next run starts Act 2 again in the same way.
 */
export class Act2Entry {
  readonly events = new TypedEmitter<Act2EntryEvents>();
  private readonly unsubscribe: (() => void)[] = [];

  constructor(
    private readonly progress: ActStateMachine,
    private readonly completion: Act1Completion,
  ) {
    this.unsubscribe.push(
      completion.events.on('changed', () => this.tryStart()),
      // Covers both a live start and a checkpoint restore that lands in Act 2.
      progress.events.on('actChanged', ({ to }) => {
        if (to === 'act2_polling') this.events.emit('started', {});
      }),
    );
  }

  /** Whether Act 2 would start now if asked. */
  get canStart(): boolean {
    return this.completion.handoffReady && !this.completion.isMessageVisible;
  }

  /** Starts Act 2 if Act 1 is complete and nothing is still on screen. Returns whether it started. */
  tryStart(): boolean {
    if (!this.canStart) return false;
    return this.progress.advanceAct();
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.events.clear();
  }
}
