import { TypedEmitter } from '../../core/TypedEmitter';
import { Civilian, type Point2, type Pose } from '../../npc/Civilian';
import { PLAYER_OCCUPANT_ID, VoterQueue, type JoinResult } from './VoterQueue';

/** What the rest of the game may ask about the player and the queue. */
export interface QueueMembership {
  readonly isPlayerQueued: boolean;
}

export interface QueueSettings {
  /** Civilians standing in the line when it forms. Must leave at least one slot free for the player. */
  readonly civilianCount: number;
  /** While the player is queued and the line has settled, the front civilian is served this often. */
  readonly releaseIntervalSeconds: number;
  /** Metres per second civilians walk. */
  readonly civilianSpeed: number;
  /** The player counts as "at the front" within this many metres of the front slot. */
  readonly arriveRadius: number;
  /**
   * WALK-AWAY RULE. If the player is further than this from their own slot for
   * `driftGraceSeconds` in a row, they lose their place and must rejoin at the back.
   */
  readonly driftDistance: number;
  readonly driftGraceSeconds: number;
}

/** Whether the line is moving: it holds until the player joins, and holds again while the player is served. */
export type QueueFlow = 'holding' | 'advancing' | 'player_at_front';
export type PlayerQueueStatus = 'not_queued' | 'queued' | 'at_front';
export type PlayerLeftReason = 'walked_away' | 'served' | 'manual';

export interface QueueEvents {
  playerJoined: { readonly slotIndex: number };
  playerLeft: { readonly reason: PlayerLeftReason };
  /** The player's slot moved forward because the line shuffled up. */
  playerAdvanced: { readonly slotIndex: number };
  /** The player is in the front slot, standing there, and the line has settled. Accreditation may begin. */
  playerReachedFront: Record<string, never>;
  /** The player has wandered off and the grace timer started. Fires once per excursion. */
  driftWarning: { readonly secondsLeft: number };
  civilianReleased: { readonly id: string };
  reset: Record<string, never>;
  /** Anything about the line's membership or status changed. */
  changed: Record<string, never>;
}

export interface QueueSnapshot {
  readonly flow: QueueFlow;
  readonly playerStatus: PlayerQueueStatus;
  /** 1-based, matching the `queue_slot_N` markers. 0 when not queued. */
  readonly playerSlot: number;
  readonly capacity: number;
  /** Slot 1 first. `occupant` is null for an empty slot. */
  readonly slots: readonly { readonly slot: number; readonly occupant: string | null }[];
  readonly frontId: string | null;
  /** Seconds until the next civilian is served, or null when the line is not advancing. */
  readonly nextReleaseIn: number | null;
  /** Seconds the player has been out of range, 0 when in range. */
  readonly driftSeconds: number;
  readonly settling: number;
}

export interface QueueSystemOptions {
  /** Slot poses, front (slot 1) first. Positions come from the world markers. */
  readonly slots: readonly Pose[];
  /** Where a served civilian walks before leaving the scene. */
  readonly departureRoute: readonly Point2[];
  readonly settings: QueueSettings;
}

/** A served civilian still this close to the front slot keeps the player from stepping in. */
const FRONT_CLEARANCE = 1.0;

/**
 * The voter queue: ordered slots, civilian occupants, the player's membership
 * and the rules that tie them together. It is a small explicit state machine
 * driven only by `update(dt, playerX, playerZ)` and a few commands, with no
 * randomness, so the same inputs always produce the same line.
 *
 * Rules, in one place:
 * - The line holds still until the player joins. Then, every
 *   `releaseIntervalSeconds`, once everyone has finished shuffling, the front
 *   civilian is served and walks off, and the line moves up one slot.
 * - The player joins at the back and is assigned the next slot. Their place in
 *   the order is that assignment, not where they happen to be standing, so they
 *   are free to walk around but can never get ahead of anyone.
 * - The player cannot be served until they are first in the order AND standing
 *   at the front slot AND the line has settled. The auto-release never serves
 *   the player; that is the accreditation step's job (`releaseFront()`).
 * - Walking away: see `QueueSettings.driftDistance`. Leaving costs only the
 *   place, and rejoining puts the player at the back. No other penalty.
 * - Reaching the front only raises `playerReachedFront`; it changes no act phase.
 */
export class QueueSystem implements QueueMembership {
  readonly events = new TypedEmitter<QueueEvents>();
  readonly civilians: readonly Civilian[];
  readonly capacity: number;

  private readonly queue: VoterQueue;
  private readonly slots: readonly Pose[];
  private readonly route: readonly Point2[];
  private readonly settings: QueueSettings;
  private readonly civilianById = new Map<string, Civilian>();

  private releaseTimer = 0;
  private driftTimer = 0;
  private driftWarned = false;
  private atFront = false;

  constructor(options: QueueSystemOptions) {
    const { slots, settings } = options;
    if (slots.length < 2) throw new Error('A queue needs at least two slots');
    if (!Number.isInteger(settings.civilianCount) || settings.civilianCount < 0 || settings.civilianCount > slots.length - 1) {
      throw new Error(`civilianCount must be 0..${slots.length - 1} so the player has a free slot`);
    }
    for (const key of ['releaseIntervalSeconds', 'civilianSpeed', 'arriveRadius', 'driftDistance', 'driftGraceSeconds'] as const) {
      if (!(settings[key] > 0)) throw new Error(`Queue setting "${key}" must be a positive number`);
    }

    this.slots = slots;
    this.route = options.departureRoute;
    this.settings = settings;
    this.capacity = slots.length;
    this.queue = new VoterQueue(slots.length);

    const civilians: Civilian[] = [];
    for (let i = 0; i < settings.civilianCount; i++) {
      const civilian = new Civilian(`civ_${String(i + 1).padStart(2, '0')}`, slots[i]!);
      civilians.push(civilian);
      this.civilianById.set(civilian.id, civilian);
    }
    this.civilians = civilians;
    this.queue.seed(civilians.map((c) => c.id));
  }

  // ---- state -------------------------------------------------------------

  get isPlayerQueued(): boolean {
    return this.queue.has(PLAYER_OCCUPANT_ID);
  }

  /** 0-based slot of the player (0 = front), or -1 when not queued. */
  get playerSlotIndex(): number {
    return this.queue.indexOf(PLAYER_OCCUPANT_ID);
  }

  /** True once the player has reached the front. Accreditation (a later step) is allowed only then. */
  get canAccredit(): boolean {
    return this.atFront;
  }

  get playerStatus(): PlayerQueueStatus {
    if (!this.isPlayerQueued) return 'not_queued';
    return this.atFront ? 'at_front' : 'queued';
  }

  get flow(): QueueFlow {
    if (!this.isPlayerQueued) return 'holding';
    return this.atFront ? 'player_at_front' : 'advancing';
  }

  /** The order, front first (occupant ids; the player is "player"). */
  get order(): readonly string[] {
    return this.queue.snapshot();
  }

  /** World pose of a 0-based slot. */
  slotPose(slotIndex: number): Pose {
    const i = Math.max(0, Math.min(this.slots.length - 1, slotIndex));
    return this.slots[i]!;
  }

  /** Where the player should stand right now, or null when not queued. */
  playerSlotPose(): Pose | null {
    const i = this.playerSlotIndex;
    return i < 0 ? null : this.slotPose(i);
  }

  snapshot(): QueueSnapshot {
    const slots: { slot: number; occupant: string | null }[] = [];
    for (let i = 0; i < this.capacity; i++) slots.push({ slot: i + 1, occupant: this.queue.idAt(i) });
    return {
      flow: this.flow,
      playerStatus: this.playerStatus,
      playerSlot: this.playerSlotIndex + 1,
      capacity: this.capacity,
      slots,
      frontId: this.queue.frontId,
      nextReleaseIn: this.canAutoRelease() ? Math.max(0, this.settings.releaseIntervalSeconds - this.releaseTimer) : null,
      driftSeconds: this.driftTimer,
      settling: this.civilians.filter((c) => c.isSettling).length,
    };
  }

  // ---- commands ----------------------------------------------------------

  /** The player joins at the back. Joining twice, or into a full line, changes nothing. */
  joinPlayer(): JoinResult {
    const result = this.queue.enqueue(PLAYER_OCCUPANT_ID);
    if (!result.ok) return result;
    this.releaseTimer = 0;
    this.clearDrift();
    this.atFront = false;
    this.events.emit('playerJoined', { slotIndex: result.slotIndex });
    this.events.emit('changed', {});
    return result;
  }

  /** The player leaves the line; everyone behind moves up. No-op (false) if not queued. */
  leavePlayer(reason: PlayerLeftReason = 'manual'): boolean {
    if (!this.isPlayerQueued) return false;
    this.queue.remove(PLAYER_OCCUPANT_ID);
    this.atFront = false;
    this.clearDrift();
    this.releaseTimer = 0;
    this.retarget();
    this.events.emit('playerLeft', { reason });
    this.events.emit('changed', {});
    return true;
  }

  /**
   * Serves whoever is at the front. A civilian walks away; if it is the player
   * they leave the line (`served`), which is how the accreditation step will
   * hand the player on. Returns the id served, or null if the line is empty.
   */
  releaseFront(): string | null {
    const before = this.playerSlotIndex;
    const id = this.queue.releaseFront();
    if (id === null) return null;

    this.releaseTimer = 0;
    if (id === PLAYER_OCCUPANT_ID) {
      this.atFront = false;
      this.clearDrift();
      this.events.emit('playerLeft', { reason: 'served' });
    } else {
      this.civilianById.get(id)?.leave(this.route);
      this.events.emit('civilianReleased', { id });
    }
    this.retarget();
    const after = this.playerSlotIndex;
    if (before >= 0 && after >= 0 && after !== before) this.events.emit('playerAdvanced', { slotIndex: after });
    this.events.emit('changed', {});
    return id;
  }

  /** Advance the simulation. `playerX/Z` is where the player is standing. */
  update(dt: number, playerX: number, playerZ: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;

    for (const civilian of this.civilians) civilian.update(dt, this.settings.civilianSpeed);

    this.updateDrift(dt, playerX, playerZ);
    this.updateRelease(dt);
    this.updateFrontArrival(playerX, playerZ);
  }

  /**
   * Back to the moment the line first formed: civilians in their original
   * slots and order (whatever they were doing), the player out of the line,
   * and every timer and flag cleared.
   */
  reset(): void {
    for (const civilian of this.civilians) civilian.reset();
    this.queue.seed(this.civilians.map((c) => c.id));
    this.releaseTimer = 0;
    this.clearDrift();
    this.atFront = false;
    this.events.emit('reset', {});
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.events.clear();
  }

  // ---- rules -------------------------------------------------------------

  private updateDrift(dt: number, px: number, pz: number): void {
    const slot = this.playerSlotPose();
    if (!slot) return;
    const distance = Math.hypot(px - slot.x, pz - slot.z);
    if (distance <= this.settings.driftDistance) {
      this.clearDrift();
      return;
    }
    if (!this.driftWarned) {
      this.driftWarned = true;
      this.events.emit('driftWarning', { secondsLeft: this.settings.driftGraceSeconds });
    }
    this.driftTimer += dt;
    if (this.driftTimer >= this.settings.driftGraceSeconds) this.leavePlayer('walked_away');
  }

  private updateRelease(dt: number): void {
    if (!this.canAutoRelease()) {
      this.releaseTimer = 0;
      return;
    }
    this.releaseTimer += dt;
    // Never start a new shuffle while the last one is still under way.
    if (this.releaseTimer >= this.settings.releaseIntervalSeconds && !this.civilians.some((c) => c.isSettling)) {
      this.releaseFront();
    }
  }

  /** The line flows only while the player is queued and a civilian (not the player) is at the front. */
  private canAutoRelease(): boolean {
    if (!this.isPlayerQueued) return false;
    const front = this.queue.frontId;
    return front !== null && front !== PLAYER_OCCUPANT_ID;
  }

  /**
   * The player has "reached the front" only when all of these hold at once, so
   * reaching it mid-shuffle just waits for the line to settle instead of firing early.
   */
  private updateFrontArrival(px: number, pz: number): void {
    if (this.atFront || this.playerSlotIndex !== 0) return;
    if (this.civilians.some((c) => c.isSettling)) return;
    const front = this.slotPose(0);
    if (this.civilians.some((c) => c.state === 'leaving' && Math.hypot(c.x - front.x, c.z - front.z) < FRONT_CLEARANCE)) return;
    if (Math.hypot(px - front.x, pz - front.z) > this.settings.arriveRadius) return;

    this.atFront = true;
    this.events.emit('playerReachedFront', {});
    this.events.emit('changed', {});
  }

  /** Send every queued civilian to the slot matching their place in the order. */
  private retarget(): void {
    const order = this.queue.snapshot();
    for (let i = 0; i < order.length; i++) {
      const civilian = this.civilianById.get(order[i]!);
      if (civilian) civilian.moveToSlot(this.slots[i]!);
    }
  }

  private clearDrift(): void {
    this.driftTimer = 0;
    this.driftWarned = false;
  }
}
