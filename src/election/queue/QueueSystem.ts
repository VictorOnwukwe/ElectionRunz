import { PLAYER_RADIUS } from '../../world/collision';
import { TypedEmitter } from '../../core/TypedEmitter';
import { chooseObservationSpot } from '../../npc/observationSpots';
import { Civilian, type MovementObstacle, type Point2, type Pose, type StationName } from '../../npc/Civilian';
import type { CollisionWorld } from '../../world/collision';
import {
  type PollingStationPoses,
  getObservationPoses,
  getQueueApproachPoint,
  getPollingStationPoses,
  getVoterExitRoute,
} from '../../world/markers';
import { PLAYER_OCCUPANT_ID, VoterQueue, type JoinResult } from './VoterQueue';

/** Seconds a player outside the line may block a line member before they step past (see isPassingPlayer). */
const PLAYER_BLOCK_GRACE_SECONDS = 3;
/** Metres from the player at which a line member that stepped past them treats them as solid again. */
const PLAYER_PASS_CLEAR_DISTANCE = 1.2;

/** What the rest of the game may ask about the player and the queue. */
export interface QueueMembership {
  readonly isPlayerQueued: boolean;
}

export interface QueueSettings {
  /** Civilians standing in the line when it forms. Must leave at least one slot free for the player. */
  readonly civilianCount: number;
  /** While the player is queued and the line has settled, the front civilian is served this often. */
  readonly releaseIntervalSeconds: number;
  /**
   * 0..0.9. Each voter is served after the base interval varied by up to this fraction either way, so the line
   * never ticks like a metronome. Default 0 (exact interval), which is what tests rely on.
   */
  readonly releaseJitter?: number;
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
  /** Probability (0..1) that a voter departs instead of staying to observe (default: 0.65). */
  readonly leaveProbability?: number;
  /** Whether the queue advances autonomously when the player is not queued (default: true). */
  readonly autoAdvance?: boolean;
  /** Maximum queue capacity (allows extending queue beyond base markers). */
  readonly maxQueueCapacity?: number;
}

/** Whether the line is moving: it holds until the player joins, and holds again while the player is served. */
export type QueueFlow = 'holding' | 'advancing' | 'player_at_front';
export type PlayerQueueStatus = 'not_queued' | 'queued' | 'at_front';
export type PlayerLeftReason = 'walked_away' | 'served' | 'manual';
export type QueueSlotState = 'free' | 'reserved' | 'occupied';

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
  /** The line closed: voters already in it may finish, nobody new is added. */
  closed: { readonly eligible: number };
  reopened: Record<string, never>;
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
  readonly slots: readonly { readonly slot: number; readonly occupant: string | null; readonly state: QueueSlotState }[];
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
  /** Where a served civilian walks before leaving the scene (optional fallback). */
  readonly departureRoute?: readonly Point2[];
  /** Station marker poses and local holding points. */
  readonly stations?: PollingStationPoses;
  /** Waypoints for voters exiting the polling area. */
  readonly exitRoute?: readonly Point2[];
  /** Positions for voters who stay to observe. */
  readonly observationPoses?: readonly Pose[];
  readonly settings: QueueSettings;
  /** World collision environment for resolving NPC obstacle checks. */
  readonly collision?: CollisionWorld;
}


/** A served civilian still this close to the front slot keeps the player from stepping in. */
const FRONT_CLEARANCE = 1.0;

/**
 * The voter queue: ordered slots, civilian occupants, the player's membership
 * and the rules that tie them together. It is a small explicit state machine
 * driven only by `update(dt, playerX, playerZ)` and a few commands.
 *
 * It manages:
 * 1. Queue membership, advancing, and front release.
 * 2. Handing released civilians into their autonomous 10-step voter journey.
 * 3. Station single-occupancy reservations (accreditation, ballot collection,
 *    voting booth, ballot box) so civilians never crowd the same spot.
 * 4. Post-vote split (leaving along exit route or staying to observe).
 */
export class QueueSystem implements QueueMembership {
  readonly events = new TypedEmitter<QueueEvents>();
  readonly capacity: number;

  private readonly _civilians: Civilian[] = [];
  private readonly initialCivilianIds: readonly string[];
  /** The opening line's civilians. Kept for the life of the system so a reset can bring back anyone who has since left. */
  private readonly openingCivilians: readonly Civilian[];
  private readonly queue: VoterQueue;
  private readonly slots: readonly Pose[];
  private readonly stationPoses: PollingStationPoses;
  private readonly exitRoute: readonly Point2[];
  private readonly observationPoses: readonly Pose[];
  private readonly settings: QueueSettings;
  private readonly collision?: CollisionWorld;
  private readonly civilianById = new Map<string, Civilian>();
  private readonly stationOccupants = new Map<StationName, string>();

  /** Queue cutoff: the line is closed to newcomers, but everyone already in it stays eligible. */
  private closed = false;
  private readonly eligibleAtClose = new Set<string>();
  /** A scenario (equipment trouble) has paused the line's progress. */
  private progressHeld = false;

  private releaseTimer = 0;
  /** Seconds the current front voter is served after. Redrawn after every release. */
  private releaseDue: number;
  private driftTimer = 0;
  private driftWarned = false;
  private atFront = false;
  private readonly obstacleBuffer: MovementObstacle[] = [];
  /** Line members currently stepping past a player who is standing in the lane but is not in the line. */
  private readonly passingPlayer = new Set<string>();
  /**
   * What happens after a released voter deposits their ballot. The population owner registers it so people who reach
   * the desk from the line get the same post-vote rules (scenario schedules, Prompt 41 intentions) as everyone else.
   */
  private postVoteHandler: ((civilian: Civilian) => void) | null = null;
  /** Everyone except the player: what people ahead of the player in the line have to avoid. */
  private readonly civilianObstacleBuffer: MovementObstacle[] = [];
  private lastPlayerX = Number.POSITIVE_INFINITY;
  private lastPlayerZ = Number.POSITIVE_INFINITY;

  constructor(options: QueueSystemOptions) {
    const { slots, settings } = options;
    if (slots.length < 2) throw new Error('A queue needs at least two slots');
    if (!Number.isInteger(settings.civilianCount) || settings.civilianCount < 0 || settings.civilianCount > slots.length - 1) {
      throw new Error(`civilianCount must be 0..${slots.length - 1} so the player has a free slot`);
    }
    for (const key of ['releaseIntervalSeconds', 'civilianSpeed', 'arriveRadius', 'driftDistance', 'driftGraceSeconds'] as const) {
      if (!(settings[key] > 0)) throw new Error(`Queue setting "${key}" must be a positive number`);
    }

    const jitter = settings.releaseJitter ?? 0;
    if (!(jitter >= 0 && jitter <= 0.9)) throw new Error('Queue setting "releaseJitter" must be between 0 and 0.9');

    this.releaseDue = settings.releaseIntervalSeconds;
    this.slots = slots;
    this.collision = options.collision;
    this.stationPoses = options.stations ?? getPollingStationPoses();
    this.exitRoute = options.exitRoute ?? getVoterExitRoute();
    this.observationPoses = options.observationPoses ?? getObservationPoses();
    this.settings = settings;
    this.capacity = settings.maxQueueCapacity ?? Math.max(slots.length, 8);
    this.queue = new VoterQueue(this.capacity);

    for (let i = 0; i < settings.civilianCount; i++) {
      // Deterministically split post-vote choices: civ_02 stays to observe, civ_01 & civ_03 leave
      const choice = i === 1 ? 'observe' : (i % 3 === 0 ? 'leave' : (settings.leaveProbability !== undefined && i / settings.civilianCount < settings.leaveProbability ? 'leave' : 'observe'));
      const civilian = new Civilian(`civ_${String(i + 1).padStart(2, '0')}`, slots[i]!, {
        postVoteChoice: choice,
      });
      this._civilians.push(civilian);
      this.civilianById.set(civilian.id, civilian);
    }
    this.openingCivilians = [...this._civilians];
    this.initialCivilianIds = this._civilians.map((c) => c.id);
    this.queue.seed(this.initialCivilianIds);
  }

  get civilians(): readonly Civilian[] {
    return this._civilians;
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
    if (this.atFront) return 'player_at_front';
    if (this.queue.isEmpty) return 'holding';
    if (!this.settings.autoAdvance && !this.isPlayerQueued) return 'holding';
    return 'advancing';
  }

  /** How many places in the line are held (civilians and the player). */
  get length(): number {
    return this.queue.length;
  }

  /** The order, front first (occupant ids; the player is "player"). */
  get order(): readonly string[] {
    return this.queue.snapshot();
  }

  /** World pose of a 0-based slot. Extends along +Z if beyond defined slot markers. */
  slotPose(slotIndex: number): Pose {
    if (slotIndex < this.slots.length) return this.slots[slotIndex]!;
    const last = this.slots[this.slots.length - 1]!;
    const step = 1.2;
    return {
      x: last.x,
      z: last.z + (slotIndex - (this.slots.length - 1)) * step,
      yaw: last.yaw,
    };
  }

  /** Where the player should stand right now, or null when not queued. */
  playerSlotPose(): Pose | null {
    const i = this.playerSlotIndex;
    return i < 0 ? null : this.slotPose(i);
  }

  // ---- station occupancy -------------------------------------------------

  isStationAvailable(station: StationName, civilianId: string): boolean {
    const occupant = this.stationOccupants.get(station);
    return occupant === undefined || occupant === civilianId;
  }

  claimStation(station: StationName, civilianId: string): void {
    this.stationOccupants.set(station, civilianId);
  }

  releaseStation(station: StationName, civilianId: string): void {
    if (this.stationOccupants.get(station) === civilianId) {
      this.stationOccupants.delete(station);
    }
  }

  snapshot(): QueueSnapshot {
    const slots: { slot: number; occupant: string | null; state: QueueSlotState }[] = [];
    for (let i = 0; i < this.capacity; i++) {
      const occupant = this.queue.idAt(i);
      let state: QueueSlotState = 'free';
      if (occupant !== null) {
        const pose = this.slotPose(i);
        if (occupant === PLAYER_OCCUPANT_ID) {
          // The player holds the slot from the moment of joining; it is occupied once they are standing in it.
          state = Math.hypot(this.lastPlayerX - pose.x, this.lastPlayerZ - pose.z) <= 0.8 ? 'occupied' : 'reserved';
        } else {
          const civ = this.civilianById.get(occupant);
          // Reserved from joining; occupied once settled on the slot.
          state = civ && !civ.isMoving && Math.hypot(civ.x - pose.x, civ.z - pose.z) < 0.15 ? 'occupied' : 'reserved';
        }
      }
      slots.push({ slot: i + 1, occupant, state });
    }
    return {
      flow: this.flow,
      playerStatus: this.playerStatus,
      playerSlot: this.playerSlotIndex + 1,
      capacity: this.capacity,
      slots,
      frontId: this.queue.frontId,
      nextReleaseIn: this.canAutoRelease() ? Math.max(0, this.releaseDue - this.releaseTimer) : null,
      driftSeconds: this.driftTimer,
      settling: this.civilians.filter((c) => c.isSettling).length,
    };
  }

  // ---- commands ----------------------------------------------------------

  /** Whether the queue has capacity for another occupant (player or civilian), and is still open. */
  canJoinCivilian(): boolean {
    return !this.closed && !this.queue.isFull;
  }

  /** True once the line has been closed to newcomers (queue cutoff). */
  get isClosed(): boolean {
    return this.closed;
  }

  /** Whether this occupant was in the line when it closed. Always false while the line is open. */
  wasEligibleAtClose(id: string): boolean {
    return this.closed && this.eligibleAtClose.has(id);
  }

  /**
   * Closes the line to newcomers. Everyone already in it (the player included) is remembered and keeps being
   * served as normal; `joinCivilian` / `joinPlayer` now refuse with `closed`. Does not start any counting.
   */
  closeQueue(): void {
    if (this.closed) return;
    this.closed = true;
    this.eligibleAtClose.clear();
    for (const id of this.queue.snapshot()) this.eligibleAtClose.add(id);
    this.events.emit('closed', { eligible: this.eligibleAtClose.size });
    this.events.emit('changed', {});
  }

  reopenQueue(): void {
    if (!this.closed) return;
    this.closed = false;
    this.eligibleAtClose.clear();
    this.events.emit('reopened', {});
    this.events.emit('changed', {});
  }

  /** Equipment trouble: the line stops being served until released. Voters stay where they are. */
  get isProgressHeld(): boolean {
    return this.progressHeld;
  }

  setProgressHeld(held: boolean): void {
    if (this.progressHeld === held) return;
    this.progressHeld = held;
    this.releaseTimer = 0;
    this.events.emit('changed', {});
  }

  /** A civilian joins at the back of the queue. */
  joinCivilian(civilian: Civilian): JoinResult {
    if (this.closed) return { ok: false, reason: 'closed' };
    const result = this.queue.enqueue(civilian.id);
    if (!result.ok) return result;
    if (!this.civilianById.has(civilian.id)) {
      this.civilianById.set(civilian.id, civilian);
      this._civilians.push(civilian);
    }
    // Turn the arrival into an ordered occupant that walks to the slot it was just given.
    civilian.enterQueue(this.slotPose(result.slotIndex));
    this.retarget();
    this.events.emit('changed', {});
    return result;
  }

  /** The civilian registered under this id, or undefined. */
  getCivilian(id: string): Civilian | undefined {
    return this.civilianById.get(id);
  }

  /** The civilians standing in line when the scene starts (rebuilt in the same order on every reset). */
  get initialCivilians(): readonly Civilian[] {
    return this.openingCivilians;
  }

  /**
   * Where arriving voters wait for a slot: behind the last possible slot, in line with the queue,
   * so walking from here to any slot never crosses another occupant.
   */
  approachPoint(): Point2 {
    return getQueueApproachPoint(this.slotPose(this.capacity - 1).z);
  }

  playerNear(x: number, z: number, distance: number): boolean {
    return Math.hypot(this.lastPlayerX - x, this.lastPlayerZ - z) < distance;
  }

  /** The slot a queue member has been given (0-based), or -1. A slot is held from the moment of joining. */
  reservedSlotOf(id: string): number {
    return this.queue.indexOf(id);
  }

  /** Removes a civilian from the queue if present. */
  removeCivilian(civilianId: string): boolean {
    const idx = this.queue.remove(civilianId);
    if (idx < 0) return false;
    this.retarget();
    this.events.emit('changed', {});
    return true;
  }

  /** Registers a civilian with the queue system without putting them into the queue line. */
  registerCivilian(civilian: Civilian): void {
    if (!this.civilianById.has(civilian.id)) {
      this.civilianById.set(civilian.id, civilian);
      this._civilians.push(civilian);
    }
  }

  /** Unregisters a civilian entirely. */
  unregisterCivilian(civilianId: string): void {
    this.removeCivilian(civilianId);
    // Never leave a station claimed by someone who is no longer here.
    for (const [station, occupant] of [...this.stationOccupants]) {
      if (occupant === civilianId) this.stationOccupants.delete(station);
    }
    this.civilianById.delete(civilianId);
    const idx = this._civilians.findIndex((c) => c.id === civilianId);
    if (idx >= 0) this._civilians.splice(idx, 1);
  }

  /** The player joins at the back. Joining twice, or into a full line, changes nothing. */
  joinPlayer(): JoinResult {
    if (this.closed) return { ok: false, reason: 'closed' };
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
   * Serves whoever is at the front. A civilian transitions into their autonomous
   * voter journey; if it is the player they leave the line (`served`), which is how
   * the accreditation step will hand the player on. Returns the id served, or null if empty.
   */
  releaseFront(): string | null {
    const before = this.playerSlotIndex;
    const id = this.queue.releaseFront();
    if (id === null) return null;

    this.releaseTimer = 0;
    this.drawReleaseDue();
    if (id === PLAYER_OCCUPANT_ID) {
      this.atFront = false;
      this.clearDrift();
      this.events.emit('playerLeft', { reason: 'served' });
    } else {
      const civilian = this.civilianById.get(id);
      if (civilian) this.startJourney(civilian);
      this.events.emit('civilianReleased', { id });
    }
    this.retarget();
    const after = this.playerSlotIndex;
    if (before >= 0 && after >= 0 && after !== before) this.events.emit('playerAdvanced', { slotIndex: after });
    this.events.emit('changed', {});
    return id;
  }

  /**
   * Where a voter who is staying to watch should stand: their usual spot if free, otherwise a free one, otherwise a
   * clear place beside the least crowded. Anyone already watching or loitering (or heading to do so) keeps their place.
   */
  pickObservationPose(civilianId: string): Pose {
    return this.pickStandingSpot(civilianId, this.observationPoses);
  }

  /** Same rule for any set of standing spots (watching spots, loiter spots): never stack two people. */
  pickStandingSpot(civilianId: string, poses: readonly Pose[], preferredIndex?: number): Pose {
    const occupied: (Point2 & { clearance?: number })[] = [];
    for (const c of this.civilians) {
      if (c.id === civilianId) continue;
      if (c.state === 'staying_to_observe' || c.state === 'loitering') occupied.push(c.destination);
      // A conversation is a small circle of people around its spot: keep well clear of all of it.
      else if (c.state === 'socializing') occupied.push({ x: c.destination.x, z: c.destination.z, clearance: 1.9 });
    }
    const preferred = preferredIndex ?? Math.max(0, this.civilians.findIndex((c) => c.id === civilianId));
    return chooseObservationSpot(poses, preferred, occupied, (x, z) => !this.collision?.isBlocked(x, z, 0.45));
  }

  /** The population owner's post-vote rules (see `postVoteHandler`); null falls back to the civilian's own choice. */
  setPostVoteHandler(handler: ((civilian: Civilian) => void) | null): void {
    this.postVoteHandler = handler;
  }

  /** Hands a civilian into the autonomous voter journey (accreditation onward), wherever they are standing. */
  startJourney(civilian: Civilian): void {
    const onPostVote = this.postVoteHandler ?? undefined;
    const obsIndex = this.civilians.indexOf(civilian) % this.observationPoses.length;
    const observationPose = this.observationPoses[obsIndex] ?? { x: -6.5, z: 2.5, yaw: 0 };
    civilian.startVoterJourney({
      stations: this.stationPoses,
      exitRoute: this.exitRoute,
      observationPose,
      pickObservationPose: (id) => this.pickObservationPose(id),
      isStationAvailable: (st, cid) => this.isStationAvailable(st, cid),
      claimStation: (st, cid) => this.claimStation(st, cid),
      releaseStation: (st, cid) => this.releaseStation(st, cid),
      onPostVote,
    });
  }

  /**
   * A player who is not in the line (e.g. after voting, or in a later act) may stand in the lane, but
   * cannot hold the line up for long: a line member they block for PLAYER_BLOCK_GRACE_SECONDS steps past
   * them, and keeps ignoring them until clear of them again. People waiting in the line never do this to
   * each other, and a player who is in the line is handled by the order rule above.
   */
  private isPassingPlayer(civilian: Civilian, playerX: number, playerZ: number): boolean {
    const inLine = civilian.state === 'queued' || civilian.state === 'moving_forward';
    if (this.passingPlayer.has(civilian.id)) {
      const clear = Math.hypot(civilian.x - playerX, civilian.z - playerZ) > PLAYER_PASS_CLEAR_DISTANCE;
      if (inLine && !clear) return true;
      this.passingPlayer.delete(civilian.id);
      return false;
    }
    if (inLine && civilian.blockedBy === PLAYER_OCCUPANT_ID && civilian.blockedSeconds > PLAYER_BLOCK_GRACE_SECONDS) {
      this.passingPlayer.add(civilian.id);
      return true;
    }
    return false;
  }

  /** Advance the simulation. `playerX/Z` is where the player is standing. */
  update(dt: number, playerX: number, playerZ: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;

    this.lastPlayerX = playerX;
    this.lastPlayerZ = playerZ;

    // One shared list of everyone who takes up space: all civilians plus the player.
    const obstacles = this.obstacleBuffer;
    const civilianObstacles = this.civilianObstacleBuffer;
    obstacles.length = 0;
    civilianObstacles.length = 0;
    for (const civilian of this.civilians) {
      if (civilian.state !== 'departed') {
        obstacles.push(civilian);
        civilianObstacles.push(civilian);
      }
    }
    obstacles.push({ id: PLAYER_OCCUPANT_ID, x: playerX, z: playerZ, radius: PLAYER_RADIUS });
    // The player can walk past people in the lane. Anyone who is ahead of the player in the line has priority over
    // the player's body, so a player standing out of place can never freeze the line; people behind still wait.
    const playerPlace = this.playerSlotIndex;
    for (const civilian of this.civilians) {
      if (civilian.state === 'departed') continue;
      const place = playerPlace >= 0 ? this.queue.indexOf(civilian.id) : -1;
      const ahead = place >= 0 && place < playerPlace;
      const passing = playerPlace < 0 && this.isPassingPlayer(civilian, playerX, playerZ);
      civilian.update(dt, this.settings.civilianSpeed, ahead || passing ? civilianObstacles : obstacles, this.collision);
    }

    this.updateDrift(dt, playerX, playerZ);
    this.updateRelease(dt);
    this.updateFrontArrival(playerX, playerZ);
  }

  /**
   * Back to the moment the line first formed: civilians in their original
   * slots and order (whatever stage they were in), all station occupancies cleared,
   * the player out of the line, and every timer and flag reset.
   */
  reset(): void {
    this.stationOccupants.clear();
    this.passingPlayer.clear();
    // Everyone who arrived after the scene started is gone; the opening line is rebuilt, including
    // anyone from it who had already left (and been unregistered).
    this._civilians.length = 0;
    this.civilianById.clear();
    for (const c of this.openingCivilians) {
      this._civilians.push(c);
      this.civilianById.set(c.id, c);
    }
    this.lastPlayerX = Number.POSITIVE_INFINITY;
    this.lastPlayerZ = Number.POSITIVE_INFINITY;
    for (const civilian of this.civilians) civilian.reset();
    this.queue.seed(this.initialCivilianIds);
    this.releaseTimer = 0;
    this.releaseDue = this.settings.releaseIntervalSeconds;
    this.clearDrift();
    this.atFront = false;
    this.closed = false;
    this.eligibleAtClose.clear();
    this.progressHeld = false;
    this.events.emit('reset', {});
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.postVoteHandler = null;
    this.stationOccupants.clear();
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
    // Advance only when interval elapsed and nobody is shuffling
    if (
      this.releaseTimer >= this.releaseDue &&
      !this.civilians.some((c) => c.isSettling)
    ) {
      this.releaseFront();
    }
  }

  /** The line flows autonomously, pausing only when the player is at the front. */
  /** The next voter is served after the base interval, varied a little so service has a human rhythm. */
  private drawReleaseDue(): void {
    const base = this.settings.releaseIntervalSeconds;
    const jitter = this.settings.releaseJitter ?? 0;
    this.releaseDue = jitter > 0 ? base * (1 + jitter * (Math.random() * 2 - 1)) : base;
  }

  private canAutoRelease(): boolean {
    if (this.progressHeld) return false;
    const front = this.queue.frontId;
    if (front === null || front === PLAYER_OCCUPANT_ID) return false;
    if (!this.settings.autoAdvance && !this.isPlayerQueued) return false;
    return true;
  }

  /**
   * The player has "reached the front" only when all of these hold at once:
   * 1. Player is in slot 1
   * 2. Line has settled
   * 3. Previous civilian has cleared the front slot clearance distance
   * 4. Player is within arriveRadius
   */
  private updateFrontArrival(px: number, pz: number): void {
    if (this.atFront || this.playerSlotIndex !== 0) return;
    if (this.civilians.some((c) => c.isSettling)) return;
    const front = this.slotPose(0);
    if (
      this.civilians.some(
        (c) =>
          c.state !== 'queued' &&
          c.state !== 'moving_forward' &&
          Math.hypot(c.x - front.x, c.z - front.z) < FRONT_CLEARANCE,
      )
    ) {
      return;
    }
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
      if (civilian) civilian.moveToSlot(this.slotPose(i));
    }
  }

  private clearDrift(): void {
    this.driftTimer = 0;
    this.driftWarned = false;
  }
}
