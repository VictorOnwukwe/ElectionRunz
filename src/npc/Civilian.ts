import { getBoothToBoxRoute, getVoterObservationRoute, type PollingStationPoses } from '../world/markers';
import { entersPersonalSpace, type CollisionWorld } from '../world/collision';

export interface Point2 {
  readonly x: number;
  readonly z: number;
}

export interface Pose extends Point2 {
  /** Facing, radians about Y. 0 faces +Z, PI faces -Z (the direction the line moves). */
  readonly yaw: number;
}

export interface MovementObstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly id?: string;
}

/**
 * Authoritative civilian voter lifecycle states.
 * Progression:
 * queued -> moving_forward -> at_accreditation -> being_accredited ->
 * accredited -> collecting_ballot -> walking_to_voting_area -> voting_privately ->
 * walking_to_ballot_box -> casting_ballot -> post_vote ->
 * leaving_polling_area (then departed) OR staying_to_observe.
 */
export type CivilianState =
  | 'arriving'
  | 'loitering'
  | 'socializing'
  | 'queued'
  | 'moving_forward'
  | 'at_accreditation'
  | 'being_accredited'
  | 'accredited'
  | 'collecting_ballot'
  | 'walking_to_voting_area'
  | 'voting_privately'
  | 'walking_to_ballot_box'
  | 'casting_ballot'
  | 'post_vote'
  | 'leaving_polling_area'
  | 'staying_to_observe'
  | 'departed'
  | 'leaving';

export type StationName = 'accreditation' | 'ballot_collection' | 'voting_booth' | 'ballot_deposit';
export type PostVoteChoice = 'leave' | 'observe' | 'socialize' | 'stand_alone';
export type PostVoteIntention = 'immediate' | 'temporary_stay' | 'long_stay' | 'leave_and_return';

export type CivilianPresenceState =
  | 'present_unvoted'
  | 'present_post_vote'
  | 'departing'
  | 'temporarily_away'
  | 'returning'
  | 'observing'
  | 'permanently_gone';

export interface CivilianVoterTimings {
  readonly accreditationDuration: number;
  readonly ballotCollectionDuration: number;
  readonly votingDuration: number;
  readonly castingDuration: number;
  readonly speedMultiplier: number;
}

export interface VoterJourneyContext {
  readonly stations: PollingStationPoses;
  readonly exitRoute: readonly Point2[];
  readonly observationPose: Pose;
  /** Where this voter should stand and watch right now, avoiding spots others already use. Falls back to `observationPose`. */
  readonly pickObservationPose?: (civilianId: string) => Pose;
  readonly isStationAvailable?: (station: StationName, civilianId: string) => boolean;
  readonly claimStation?: (station: StationName, civilianId: string) => void;
  readonly releaseStation?: (station: StationName, civilianId: string) => void;
  readonly onPostVote?: (civilian: Civilian) => void;
}

/** Something a voter visibly carries. Drawn by `QueueView`; used by procedural scenarios. */
export type CivilianCarrying = 'phone' | 'cane';

/** Marks a civilian as taking part in a procedural scenario. Ordinary systems leave such a civilian alone. */
export interface CivilianException {
  readonly scenarioId: string;
  readonly instanceId: string;
}

export interface CivilianOptions {
  readonly timings?: Partial<CivilianVoterTimings>;
  readonly postVoteChoice?: PostVoteChoice;
  readonly postVoteIntention?: PostVoteIntention;
  readonly leaveProbability?: number;
  readonly initialState?: CivilianState;
}

/** Seconds blocked before a station-bound voter may step round whoever is in the way. */
const DEADLOCK_SECONDS = 3;
/**
 * Last resort. A free-walking voter who has been held up this long (hemmed in between people who will not
 * yield, such as a line) passes through them for a moment rather than freezing everyone behind.
 */
const PASS_THROUGH_AFTER_SECONDS = 6;
const PASS_THROUGH_SECONDS = 2.5;

function civilianHash(id: string, salt: number): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) {
    h = ((h << 5) - h + id.charCodeAt(i)) | 0;
  }
  const x = Math.sin((h ^ (salt * 1337)) * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Simulation state of one civilian voter: where they are, what stage of the
 * civic process they occupy, and their logical inventory (ballot possession,
 * accreditation, vote cast). No Three.js; presentation views read state and positions.
 */
export class Civilian {
  x: number;
  z: number;
  yaw: number;
  state: CivilianState = 'queued';

  /** Logical voter status flags */
  hasBallot = false;
  hasVoted = false;
  isAccredited = false;
  postVoteChoice: PostVoteChoice = 'leave';
  postVoteIntention: PostVoteIntention = 'long_stay';
  dwellDeadline = Infinity;
  depositTime = 0;
  returnAt: number | null = null;
  hasReturned = false;
  stateTimer = 0;
  readonly radius = 0.35;

  get presenceState(): CivilianPresenceState {
    if (this.state === 'departed') {
      return this.returnAt !== null ? 'temporarily_away' : 'permanently_gone';
    }
    if (this.state === 'leaving_polling_area' || this.state === 'leaving') {
      return 'departing';
    }
    if (this.hasReturned && this.isMoving && this.state === 'staying_to_observe') {
      return 'returning';
    }
    if (this.state === 'staying_to_observe') {
      return 'observing';
    }
    if (this.hasVoted) {
      return 'present_post_vote';
    }
    return 'present_unvoted';
  }

  /**
   * Set while a procedural scenario owns this civilian. The population director does not make
   * arrival or queue decisions for them, and no scenario may claim a civilian that already has one.
   */
  exception: CivilianException | null = null;
  /** What this voter is visibly carrying, if anything (a phone, a walking stick). */
  carrying: CivilianCarrying | null = null;
  /** Extra seconds spent at the ballot desk the next time they collect a ballot (a replacement paper). */
  collectBonusSeconds = 0;

  readonly timings: CivilianVoterTimings;
  private readonly initialState: CivilianState;

  private moving = false;
  private target: Pose;
  private route: readonly Point2[] = [];
  private routeIndex = 0;
  private journeyContext: VoterJourneyContext | null = null;
  private lastStepUsed = 0;
  private blocker: string | null = null;
  private blockedFor = 0;
  /** While above zero this voter does not treat other people as obstacles (walls still apply). */
  private passThroughRemaining = 0;
  /** While above zero the civilian stands where they are: no movement, no timers. Counts down by itself. */
  private holdRemaining = 0;
  private holdLabel: string | null = null;
  /** Which way this civilian prefers to step round someone in the way: +1 or -1. Fixed per id so it never flickers. */
  private readonly sidePreference: 1 | -1;

  constructor(
    readonly id: string,
    private readonly home: Pose,
    options?: CivilianOptions,
  ) {
    this.x = home.x;
    this.z = home.z;
    this.yaw = home.yaw;
    this.target = home;
    this.initialState = options?.initialState ?? 'queued';
    this.state = this.initialState;

    const hAcc = civilianHash(id, 2);
    const hBal = civilianHash(id, 3);
    const hVote = civilianHash(id, 4);
    const hCast = civilianHash(id, 5);
    const hChoice = civilianHash(id, 6);
    this.sidePreference = civilianHash(id, 7) < 0.5 ? 1 : -1;

    this.timings = {
      speedMultiplier: options?.timings?.speedMultiplier ?? 1.0,
      accreditationDuration: options?.timings?.accreditationDuration ?? 1.6 + hAcc * 0.6,
      ballotCollectionDuration: options?.timings?.ballotCollectionDuration ?? 0.9 + hBal * 0.4,
      votingDuration: options?.timings?.votingDuration ?? 2.2 + hVote * 1.6,
      castingDuration: options?.timings?.castingDuration ?? 1.0 + hCast * 0.4,
    };

    if (options?.postVoteChoice) {
      this.postVoteChoice = options.postVoteChoice;
    } else {
      const p = options?.leaveProbability ?? 0.65;
      this.postVoteChoice = hChoice < p ? 'leave' : 'observe';
    }
    if (options?.postVoteIntention) {
      this.postVoteIntention = options.postVoteIntention;
    }
  }

  /** True while walking between points. */
  get isMoving(): boolean {
    return this.moving;
  }

  /** True during the rare last-resort moment when a long-blocked walker passes through whoever is in the way. */
  get isPassingThrough(): boolean {
    return this.passThroughRemaining > 0;
  }

  /** Where this voter is heading (or standing). */
  get destination(): Point2 {
    return this.target;
  }

  /** True while shuffling toward a queue slot in the line. */
  get isSettling(): boolean {
    return (this.state === 'queued' || this.state === 'moving_forward') && this.moving;
  }

  /** True while the civilian is standing still on a scenario's behalf. */
  get isHeld(): boolean {
    return this.holdRemaining > 0;
  }

  get heldFor(): string | null {
    return this.holdRemaining > 0 ? this.holdLabel : null;
  }

  /**
   * Freezes this civilian in place for at most `seconds` (their timers stop too, so a voter held
   * mid-accreditation resumes where they left off). The hold ends by itself, so nobody can be left
   * stranded if whatever asked for it never comes back.
   */
  hold(seconds: number, label = 'hold'): void {
    this.holdRemaining = Math.max(0, seconds);
    this.holdLabel = this.holdRemaining > 0 ? label : null;
  }

  releaseHold(): void {
    this.holdRemaining = 0;
    this.holdLabel = null;
  }

  /**
   * Turned away or declined at accreditation: lets go of every station, drops the hold, and walks
   * the given route out of the polling unit.
   */
  sendHome(route: readonly Point2[]): void {
    this.releaseHold();
    if (this.journeyContext) {
      this.journeyContext.releaseStation?.('accreditation', this.id);
      this.journeyContext.releaseStation?.('ballot_collection', this.id);
      this.journeyContext.releaseStation?.('voting_booth', this.id);
      this.journeyContext.releaseStation?.('ballot_deposit', this.id);
    }
    this.hasBallot = false;
    this.carrying = null;
    this.leave(route);
  }

  /** Id of the person currently stopping this civilian (player or civilian), or null. Debug only. */
  get blockedBy(): string | null {
    return this.blocker;
  }

  /** Index of the waypoint being walked to, or -1 when not following a route. Debug only. */
  get routeWaypointIndex(): number {
    return this.route.length > 0 && this.routeIndex < this.route.length ? this.routeIndex : -1;
  }

  /** The points still to walk through, ending at the destination. Debug only. */
  get remainingPath(): readonly Point2[] {
    const pts: Point2[] = [];
    for (let i = Math.max(this.routeIndex, 0); i < this.route.length; i++) pts.push(this.route[i]!);
    if (this.moving) pts.push(this.target);
    return pts;
  }

  /** Seconds spent continuously blocked by someone or something. Debug and deadlock handling. */
  get blockedSeconds(): number {
    return this.blockedFor;
  }

  /** Current movement destination point. */
  get currentTarget(): Point2 {
    if (this.route.length > 0 && this.routeIndex < this.route.length) {
      return this.route[this.routeIndex]!;
    }
    return this.target;
  }

  /** Walk to an arbitrary target pose and optionally change state. */
  walkTo(target: Pose, nextState?: CivilianState, route?: readonly Point2[]): void {
    this.target = target;
    this.route = route ? [...route] : [];
    this.routeIndex = 0;
    this.moving = this.x !== target.x || this.z !== target.z || (this.route.length > 0);
    if (nextState) this.state = nextState;
    if (!this.moving) this.yaw = target.yaw;
  }

  /**
   * Joins the line: from now on this civilian is an ordered occupant that walks to
   * (and waits at) the slot it was given. Used by newly arrived voters, who until
   * now were free-walking and so ignored by `moveToSlot`.
   */
  enterQueue(slot: Pose): void {
    this.route = [];
    this.routeIndex = 0;
    this.target = slot;
    this.moving = this.x !== slot.x || this.z !== slot.z;
    this.state = this.moving ? 'moving_forward' : 'queued';
    if (!this.moving) this.yaw = slot.yaw;
  }

  /** Stands still where they are, dropping the current route. Used when waiting in place for a queue slot. */
  stopMoving(): void {
    this.moving = false;
    this.route = [];
    this.routeIndex = 0;
    this.target = { x: this.x, z: this.z, yaw: this.yaw };
  }

  /** Walk to a queue slot. Ignored once released from the line. */
  moveToSlot(slot: Pose): void {
    if (this.state !== 'queued' && this.state !== 'moving_forward') return;
    this.target = slot;
    this.moving = this.x !== slot.x || this.z !== slot.z;
    this.state = this.moving ? 'moving_forward' : 'queued';
    if (!this.moving) this.yaw = slot.yaw;
  }

  /**
   * Released from the front of the queue: begins the autonomous voter journey.
   */
  startVoterJourney(context: VoterJourneyContext): void {
    this.journeyContext = context;
    this.state = 'at_accreditation';
    const isFree = context.isStationAvailable?.('accreditation', this.id) ?? true;
    if (isFree) {
      context.claimStation?.('accreditation', this.id);
      this.target = context.stations.accreditation;
    } else {
      this.target = {
        x: context.stations.accreditation.x,
        z: context.stations.accreditation.z + 1.0,
        yaw: context.stations.accreditation.yaw,
      };
    }
    this.route = [];
    this.routeIndex = 0;
    this.moving = true;
  }

  /**
   * Gives a civilian who is already part-way through the voter journey (placed mid-way when the scene
   * is built) its journey context WITHOUT restarting it, so it keeps its state and station.
   */
  attachJourney(context: VoterJourneyContext): void {
    this.journeyContext = context;
  }

  /** Legacy / direct route departure (walk the route, then depart). */
  leave(route: readonly Point2[]): void {
    this.state = 'leaving';
    this.route = route;
    this.routeIndex = 0;
    this.moving = route.length > 0;
    if (route.length === 0) this.state = 'departed';
  }

  update(
    dt: number,
    speed: number,
    obstacles?: readonly MovementObstacle[],
    collision?: CollisionWorld,
  ): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;
    this.blocker = null;
    if (this.passThroughRemaining > 0) this.passThroughRemaining -= dt;
    this.update_(dt, speed, obstacles, collision);
    if (this.blocker !== null) this.blockedFor += dt;
    else this.blockedFor = 0;
    // Line members keep their order, so only people outside the line may ever pass through.
    if (
      this.blockedFor > PASS_THROUGH_AFTER_SECONDS &&
      this.passThroughRemaining <= 0 &&
      this.state !== 'queued' &&
      this.state !== 'moving_forward'
    ) {
      this.passThroughRemaining = PASS_THROUGH_SECONDS;
    }
  }


  private update_(
    dt: number,
    speed: number,
    obstacles?: readonly MovementObstacle[],
    collision?: CollisionWorld,
  ): void {
    if (this.holdRemaining > 0) {
      this.holdRemaining -= dt;
      if (this.holdRemaining <= 0) this.releaseHold();
      return;
    }

    const effectiveSpeed = speed * this.timings.speedMultiplier;
    let budget = effectiveSpeed * dt;

    // Multi-point route following for any state with active waypoints
    if (this.route.length > 0) {
      while (budget > 0 && this.routeIndex < this.route.length) {
        const point = this.route[this.routeIndex]!;
        const left = this.stepToward(point, budget, obstacles, collision);
        if (left !== null) return;
        budget -= this.lastStepUsed;
        this.routeIndex += 1;
      }
      if (this.routeIndex >= this.route.length) {
        this.route = [];
        this.routeIndex = 0;
        if (this.state === 'leaving_polling_area' || this.state === 'leaving') {
          this.state = 'departed';
          this.moving = false;
          return;
        }
        if (Math.hypot(this.x - this.target.x, this.z - this.target.z) < 0.05) {
          this.moving = false;
          this.yaw = this.target.yaw;
        }
      }
      if (this.state === 'leaving_polling_area' || this.state === 'leaving') {
        return;
      }
    }

    // 0. Arriving / Loitering / Socializing
    if (this.state === 'arriving') {
      if (this.moving) {
        const left = this.stepToward(this.target, budget, obstacles, collision);
        if (left !== null) return;
        this.moving = false;
        this.yaw = this.target.yaw;
      }
      return;
    }

    if (this.state === 'loitering' || this.state === 'socializing') {
      if (this.moving) {
        const left = this.stepToward(this.target, budget, obstacles, collision);
        if (left !== null) return;
        this.moving = false;
        this.yaw = this.target.yaw;
      }
      if (this.stateTimer > 0) {
        this.stateTimer = Math.max(0, this.stateTimer - dt);
      }
      return;
    }

    // 1. In queue / shuffling
    if (this.state === 'queued' || this.state === 'moving_forward') {
      if (!this.moving) return;
      if (this.stepToward(this.target, budget, obstacles, collision) !== null) return;
      this.moving = false;
      this.yaw = this.target.yaw;
      this.state = 'queued';
      return;
    }

    // 2. Walking to accreditation
    if (this.state === 'at_accreditation') {
      if (!this.journeyContext) return;
      const acc = this.journeyContext.stations.accreditation;
      const isFree = this.journeyContext.isStationAvailable?.('accreditation', this.id) ?? true;
      if (isFree && (this.target.x !== acc.x || this.target.z !== acc.z)) {
        this.journeyContext.claimStation?.('accreditation', this.id);
        this.target = acc;
        this.moving = true;
      }

      if (this.moving) {
        const left = this.stepToward(this.target, budget, obstacles, collision);
        if (left !== null) return;
        budget = 0;
        this.moving = false;
        this.yaw = this.target.yaw;
      }

      if (Math.hypot(this.x - acc.x, this.z - acc.z) < 0.05) {
        this.state = 'being_accredited';
        this.stateTimer = this.timings.accreditationDuration;
      }
      return;
    }

    // 3. Being accredited at BVAS table
    if (this.state === 'being_accredited') {
      this.stateTimer -= dt;
      if (this.stateTimer > 0) return;
      this.isAccredited = true;
      this.journeyContext?.releaseStation?.('accreditation', this.id);
      this.state = 'accredited';
      if (!this.journeyContext) return;
      this.target = this.journeyContext.stations.ballotCollection;
      this.moving = true;
      this.journeyContext.claimStation?.('ballot_collection', this.id);
      return;
    }

    // 4. Accredited: walking to ballot issuance table
    if (this.state === 'accredited') {
      const left = this.stepToward(this.target, budget, obstacles, collision);
      if (left !== null) return;
      budget = 0;
      this.moving = false;
      this.yaw = this.target.yaw;
      this.state = 'collecting_ballot';
      this.stateTimer = this.timings.ballotCollectionDuration + this.collectBonusSeconds;
      this.collectBonusSeconds = 0;
      return;
    }

    // 5. Collecting ballot paper from official
    if (this.state === 'collecting_ballot') {
      this.stateTimer -= dt;
      if (this.stateTimer > 0) return;
      this.hasBallot = true;
      this.journeyContext?.releaseStation?.('ballot_collection', this.id);
      this.state = 'walking_to_voting_area';
      this.routeToVotingBooth();
      return;
    }

    // 6. Walking to private voting booth (or waiting point if booth occupied)
    if (this.state === 'walking_to_voting_area') {
      if (!this.journeyContext) return;
      const booth = this.journeyContext.stations.votingBooth;
      const isBoothFree = this.journeyContext.isStationAvailable?.('voting_booth', this.id) ?? true;

      // If heading to or waiting at holding point and booth is now free, retarget to booth
      if (isBoothFree && (this.target.x !== booth.x || this.target.z !== booth.z)) {
        this.journeyContext.claimStation?.('voting_booth', this.id);
        this.target = booth;
        this.moving = true;
      }

      if (this.moving) {
        const left = this.stepToward(this.target, budget, obstacles, collision);
        if (left !== null) return;
        budget = 0;
        this.moving = false;
        this.yaw = this.target.yaw;
      }

      // If reached booth, enter private voting
      if (Math.hypot(this.x - booth.x, this.z - booth.z) < 0.05) {
        this.state = 'voting_privately';
        this.stateTimer = this.timings.votingDuration;
      }
      return;
    }

    // 7. Voting privately behind booth screen
    if (this.state === 'voting_privately') {
      this.stateTimer -= dt;
      if (this.stateTimer > 0) return;
      this.journeyContext?.releaseStation?.('voting_booth', this.id);
      this.state = 'walking_to_ballot_box';
      this.routeToBallotBox();
      return;
    }

    // 8. Walking to ballot box (or waiting point if box occupied)
    if (this.state === 'walking_to_ballot_box') {
      if (!this.journeyContext) return;
      const box = this.journeyContext.stations.ballotDeposit;
      const isBoxFree = this.journeyContext.isStationAvailable?.('ballot_deposit', this.id) ?? true;

      if (isBoxFree && (this.target.x !== box.x || this.target.z !== box.z)) {
        this.journeyContext.claimStation?.('ballot_deposit', this.id);
        this.target = box;
        this.route = this.boxApproachRoute();
        this.routeIndex = 0;
        this.moving = true;
      }

      if (this.moving) {
        const left = this.stepToward(this.target, budget, obstacles, collision);
        if (left !== null) return;
        budget = 0;
        this.moving = false;
        this.yaw = this.target.yaw;
      }

      // If reached box, enter casting ballot
      if (Math.hypot(this.x - box.x, this.z - box.z) < 0.05) {
        this.state = 'casting_ballot';
        this.stateTimer = this.timings.castingDuration;
      }
      return;
    }

    // 9. Casting ballot into the ballot box
    if (this.state === 'casting_ballot') {
      this.stateTimer -= dt;
      if (this.stateTimer > 0) return;
      this.hasBallot = false;
      this.hasVoted = true;
      this.journeyContext?.releaseStation?.('ballot_deposit', this.id);
      this.state = 'post_vote';
      this.setupPostVote();
      return;
    }

    // 10. Post-vote transition
    if (this.state === 'post_vote') {
      this.setupPostVote();
      return;
    }

    // 11. Staying to observe: walk to observation pose and remain there
    if (this.state === 'staying_to_observe') {
      if (!this.moving) return;
      const left = this.stepToward(this.target, budget, obstacles, collision);
      if (left !== null) return;
      this.moving = false;
      this.yaw = this.target.yaw;
      return;
    }
  }

  /** Full reset back to initial line formation or initial state. */
  reset(): void {
    if (this.journeyContext) {
      this.journeyContext.releaseStation?.('accreditation', this.id);
      this.journeyContext.releaseStation?.('ballot_collection', this.id);
      this.journeyContext.releaseStation?.('voting_booth', this.id);
      this.journeyContext.releaseStation?.('ballot_deposit', this.id);
    }
    this.journeyContext = null;
    this.exception = null;
    this.carrying = null;
    this.collectBonusSeconds = 0;
    this.releaseHold();
    this.blockedFor = 0;
    this.passThroughRemaining = 0;
    this.state = this.initialState;
    this.moving = false;
    this.hasBallot = false;
    this.hasVoted = false;
    this.isAccredited = false;
    this.postVoteIntention = 'long_stay';
    this.dwellDeadline = Infinity;
    this.depositTime = 0;
    this.returnAt = null;
    this.hasReturned = false;
    this.stateTimer = 0;
    this.route = [];
    this.routeIndex = 0;
    this.target = this.home;
    this.x = this.home.x;
    this.z = this.home.z;
    this.yaw = this.home.yaw;
  }

  private routeToVotingBooth(): void {
    if (!this.journeyContext) return;
    const isFree = this.journeyContext.isStationAvailable?.('voting_booth', this.id) ?? true;
    if (isFree) {
      this.journeyContext.claimStation?.('voting_booth', this.id);
      this.target = this.journeyContext.stations.votingBooth;
    } else {
      this.target = {
        ...this.journeyContext.stations.boothWaitingPoint,
        yaw: Math.PI,
      };
    }
    this.moving = this.x !== this.target.x || this.z !== this.target.z;
  }

  private routeToBallotBox(): void {
    if (!this.journeyContext) return;
    const isFree = this.journeyContext.isStationAvailable?.('ballot_deposit', this.id) ?? true;
    if (isFree) {
      this.journeyContext.claimStation?.('ballot_deposit', this.id);
      this.target = this.journeyContext.stations.ballotDeposit;
    } else {
      this.target = {
        ...this.journeyContext.stations.ballotBoxWaitingPoint,
        yaw: Math.PI,
      };
    }
    this.route = isFree ? this.boxApproachRoute() : [];
    this.routeIndex = 0;
    this.moving = this.x !== this.target.x || this.z !== this.target.z || this.route.length > 0;
  }

  /**
   * Step out level with the ballot box before walking in, so the stand is never cut across.
   * Not needed once already level with (or past) the box on the open side.
   */
  private boxApproachRoute(): readonly Point2[] {
    if (!this.journeyContext) return [];
    const stations = this.journeyContext.stations;
    return this.z >= stations.ballotDeposit.z ? [] : getBoothToBoxRoute(stations);
  }

  /** A place to stand and watch from that nobody else is on. */
  private watchingSpot(): Pose {
    const ctx = this.journeyContext!;
    return ctx.pickObservationPose?.(this.id) ?? ctx.observationPose;
  }

  private setupPostVote(): void {
    if (this.journeyContext?.onPostVote) {
      this.journeyContext.onPostVote(this);
      return;
    }
    if (!this.journeyContext) return;
    if (this.postVoteChoice === 'leave') {
      this.state = 'leaving_polling_area';
      this.route = this.journeyContext.exitRoute;
      this.routeIndex = 0;
      this.moving = this.route.length > 0;
      if (!this.moving) this.state = 'departed';
    } else if (this.postVoteChoice === 'observe') {
      this.state = 'staying_to_observe';
      this.target = this.watchingSpot();
      this.route = getVoterObservationRoute(this.target);
      this.routeIndex = 0;
      this.moving = this.x !== this.target.x || this.z !== this.target.z;
    } else if (this.postVoteChoice === 'socialize') {
      this.state = 'socializing';
      this.target = this.watchingSpot();
      this.route = getVoterObservationRoute(this.target);
      this.routeIndex = 0;
      this.moving = true;
      this.stateTimer = 30;
    } else {
      this.state = 'loitering';
      this.target = this.watchingSpot();
      this.route = getVoterObservationRoute(this.target);
      this.routeIndex = 0;
      this.moving = this.x !== this.target.x || this.z !== this.target.z;
      this.stateTimer = 40;
    }
  }

  /**
   * Moves up to `max` metres toward `to`. Returns null if it arrived (and
   * snapped exactly onto it), otherwise the metres still to go.
   *
   * Two rules keep movement honest:
   * - People: a step that would bring this civilian closer than the combined
   *   personal-space radius to someone else is not taken. Free-walking civilians
   *   first try to step round (always to their own fixed preferred side); queue
   *   members and station-bound voters simply wait, so the line never reorders.
   *   A step that moves away from someone is always allowed, so overlap resolves.
   * - Walls: the resulting position is pushed out of any world collider.
   */
  private stepToward(
    to: Point2,
    max: number,
    obstacles?: readonly MovementObstacle[],
    collision?: CollisionWorld,
  ): number | null {
    const dx = to.x - this.x;
    const dz = to.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.0001) {
      this.lastStepUsed = 0;
      return null;
    }

    const ux = dx / dist;
    const uz = dz / dist;
    const stepDist = Math.min(dist, max);
    let nextX = this.x + ux * stepDist;
    let nextZ = this.z + uz * stepDist;
    let heading = Math.atan2(dx, dz);

    if (obstacles) {
      const blocking = this.findBlocker(nextX, nextZ, obstacles);
      if (blocking) {
        this.blocker = blocking.id ?? 'obstacle';
        const side = this.canSidestep() ? this.trySidestep(ux, uz, stepDist, obstacles, collision) : null;
        if (!side) {
          // Wait. The step is not taken and the route/target are kept, so movement resumes when space opens.
          this.lastStepUsed = 0;
          return dist;
        }
        nextX = side.x;
        nextZ = side.z;
        heading = Math.atan2(nextX - this.x, nextZ - this.z);
      }
    }

    if (collision) {
      const resolved = collision.resolve({ x: nextX, z: nextZ }, this.radius);
      if (obstacles && (resolved.x !== nextX || resolved.z !== nextZ)) {
        const blocker = this.findBlocker(resolved.x, resolved.z, obstacles);
        if (blocker) {
          this.blocker = blocker.id ?? 'obstacle';
          this.lastStepUsed = 0;
          return dist;
        }
      }
      nextX = resolved.x;
      nextZ = resolved.z;
    }

    if (dist <= max && !collision && !obstacles) {
      this.x = to.x;
      this.z = to.z;
      this.lastStepUsed = dist;
      return null;
    }

    const actualStep = Math.hypot(nextX - this.x, nextZ - this.z);
    this.x = nextX;
    this.z = nextZ;
    if (actualStep > 0.0001) this.yaw = heading;
    this.lastStepUsed = actualStep;
    const remainingDist = Math.hypot(to.x - this.x, to.z - this.z);
    if (remainingDist <= 0.001) {
      this.x = to.x;
      this.z = to.z;
      return null;
    }
    return remainingDist;
  }

  /**
   * The first person this step would walk into, or null. Checks the whole step
   * (not just where it ends) so a large step cannot jump over someone. Moving
   * away from someone is never blocked.
   */
  private findBlocker(nextX: number, nextZ: number, obstacles: readonly MovementObstacle[]): MovementObstacle | null {
    if (this.passThroughRemaining > 0) return null;
    for (const obs of obstacles) {
      if (obs.id !== this.id && entersPersonalSpace(this.x, this.z, nextX, nextZ, obs, this.radius)) return obs;
    }
    return null;
  }

  /**
   * Queue members hold their place, and station-bound voters normally wait their turn. But anyone who
   * has been held up for a few seconds may step round, so two people in each other's way never
   * wait on each other forever.
   */
  private canSidestep(): boolean {
    if (this.blockedFor > DEADLOCK_SECONDS && this.state !== 'queued' && this.state !== 'moving_forward') return true;
    switch (this.state) {
      case 'arriving':
      case 'loitering':
      case 'socializing':
      case 'staying_to_observe':
      case 'leaving_polling_area':
      case 'leaving':
      case 'post_vote':
        return true;
      default:
        return false;
    }
  }

  /** Tries a few headings off to this civilian's preferred side, then the other. Null if none is clear. */
  private trySidestep(
    ux: number,
    uz: number,
    stepDist: number,
    obstacles: readonly MovementObstacle[],
    collision?: CollisionWorld,
  ): Point2 | null {
    const side = this.sidePreference;
    for (const deg of [55, 90, -55, -90]) {
      const a = (deg * side * Math.PI) / 180;
      const c = Math.cos(a);
      const sn = Math.sin(a);
      const dirX = ux * c - uz * sn;
      const dirZ = ux * sn + uz * c;
      const x = this.x + dirX * stepDist;
      const z = this.z + dirZ * stepDist;
      if (this.findBlocker(x, z, obstacles)) continue;
      if (collision?.isBlocked(x, z, this.radius)) continue;
      return { x, z };
    }
    return null;
  }
}
