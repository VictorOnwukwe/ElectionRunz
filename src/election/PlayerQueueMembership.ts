/**
 * What the rest of the game is allowed to ask about the player and the queue.
 * The tutorial depends only on this, so it never needs to know how the queue works.
 */
export interface QueueMembership {
  readonly isPlayerQueued: boolean;
}

/**
 * Placeholder for the real voter queue (Act 1 Prompt 8). It only records
 * whether the player has joined, so the tutorial's final step has something
 * real to confirm against. Prompt 8 replaces this with slots, NPC occupants and
 * front-of-line logic behind the same `QueueMembership` interface.
 */
export class PlayerQueueMembership implements QueueMembership {
  private queued = false;

  get isPlayerQueued(): boolean {
    return this.queued;
  }

  /** Returns false (and changes nothing) if the player is already in the queue. */
  join(): boolean {
    if (this.queued) return false;
    this.queued = true;
    return true;
  }

  leave(): void {
    this.queued = false;
  }

  reset(): void {
    this.queued = false;
  }
}
