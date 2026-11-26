/** Occupant id used for the player. NPC ids must not collide with it. */
export const PLAYER_OCCUPANT_ID = 'player';

export type JoinResult =
  | { readonly ok: true; readonly slotIndex: number }
  | { readonly ok: false; readonly reason: 'already_queued' | 'full' | 'closed' };

/**
 * The ordered line, and nothing else: who stands where. Pure data, no time, no
 * positions, no Three.js. Order is the array order (index 0 is the front), never
 * scene hierarchy or world coordinates, so it can be inspected, reset and tested
 * in isolation.
 *
 * Slot indices here are 0-based (0 = front). The PU-01 markers number their
 * slots from 1 (`queue_slot_1` = head of line); debug displays use that 1-based
 * numbering, so display index = slot index + 1.
 *
 * Closing gaps is automatic: removing or releasing an occupant shifts everyone
 * behind them forward by one.
 */
export class VoterQueue {
  private order: string[] = [];

  constructor(readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new Error(`VoterQueue capacity must be a positive integer, got ${capacity}`);
    }
  }

  get length(): number {
    return this.order.length;
  }

  get isEmpty(): boolean {
    return this.order.length === 0;
  }

  get isFull(): boolean {
    return this.order.length >= this.capacity;
  }

  /** Occupant at the front, or null when the line is empty. */
  get frontId(): string | null {
    return this.order[0] ?? null;
  }

  /** Occupant at the back, or null when the line is empty. */
  get backId(): string | null {
    return this.order[this.order.length - 1] ?? null;
  }

  idAt(slotIndex: number): string | null {
    return this.order[slotIndex] ?? null;
  }

  /** Slot index of an occupant, or -1 if it is not in the line. */
  indexOf(id: string): number {
    return this.order.indexOf(id);
  }

  has(id: string): boolean {
    return this.order.includes(id);
  }

  /** Copy of the line, front first. Safe to keep. */
  snapshot(): readonly string[] {
    return [...this.order];
  }

  /** Replaces the whole line (front first). Used to build the opening line and on reset. */
  seed(ids: readonly string[]): void {
    if (ids.length > this.capacity) {
      throw new Error(`Cannot seed ${ids.length} occupants into a queue of ${this.capacity}`);
    }
    if (new Set(ids).size !== ids.length) throw new Error('Cannot seed a queue with duplicate occupants');
    this.order = [...ids];
  }

  /** Adds an occupant at the back. An id already in the line is never added twice. */
  enqueue(id: string): JoinResult {
    if (this.has(id)) return { ok: false, reason: 'already_queued' };
    if (this.isFull) return { ok: false, reason: 'full' };
    this.order.push(id);
    return { ok: true, slotIndex: this.order.length - 1 };
  }

  /** Removes an occupant wherever they are; the line closes up. Returns their old slot, or -1. */
  remove(id: string): number {
    const index = this.order.indexOf(id);
    if (index >= 0) this.order.splice(index, 1);
    return index;
  }

  /** Removes and returns whoever is at the front, or null if the line is empty. */
  releaseFront(): string | null {
    return this.order.shift() ?? null;
  }

  clear(): void {
    this.order = [];
  }
}
