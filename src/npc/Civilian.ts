import type { PollingStationPoses } from '../world/markers';

export interface Point2 {
  readonly x: number;
  readonly z: number;
}

export interface Pose extends Point2 {
  /** Facing, radians about Y. 0 faces +Z, PI faces -Z (the direction the line moves). */
  readonly yaw: number;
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
  readonly isStationAvailable?: (station: StationName, civilianId: string) => boolean;
  readonly claimStation?: (station: StationName, civilianId: string) => void;
  readonly releaseStation?: (station: StationName, civilianId: string) => void;
  readonly onPostVote?: (civilian: Civilian) => void;
}

export interface CivilianOptions {
  readonly timings?: Partial<CivilianVoterTimings>;
  readonly postVoteChoice?: PostVoteChoice;
  readonly leaveProbability?: number;
  readonly initialState?: CivilianState;
}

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
  stateTimer = 0;

  readonly timings: CivilianVoterTimings;
  private readonly initialState: CivilianState;

  private moving = false;
  private target: Pose;
  private route: readonly Point2[] = [];
  private routeIndex = 0;
  private journeyContext: VoterJourneyContext | null = null;
  private lastStepUsed = 0;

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
  }

  /** True while walking between points. */
  get isMoving(): boolean {
    return this.moving;
  }

  /** True while shuffling toward a queue slot in the line. */
  get isSettling(): boolean {
    return (this.state === 'queued' || this.state === 'moving_forward') && this.moving;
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

  /** Legacy / direct route departure (walk the route, then depart). */
  leave(route: readonly Point2[]): void {
    this.state = 'leaving';
    this.route = route;
    this.routeIndex = 0;
    this.moving = route.length > 0;
    if (route.length === 0) this.state = 'departed';
  }

  update(dt: number, speed: number): void {
    if (!(dt > 0) || !Number.isFinite(dt)) return;

    const effectiveSpeed = speed * this.timings.speedMultiplier;
    let budget = effectiveSpeed * dt;

    // 0. Arriving / Loitering / Socializing
    if (this.state === 'arriving') {
      if (this.route.length > 0) {
        while (budget > 0) {
          const point = this.route[this.routeIndex];
          if (!point) break;
          const left = this.stepToward(point, budget);
          if (left !== null) return;
          budget -= this.lastStepUsed;
          this.routeIndex += 1;
          if (this.routeIndex >= this.route.length) {
            this.moving = false;
            this.yaw = this.target.yaw;
            return;
          }
        }
        return;
      }
      if (this.moving) {
        const left = this.stepToward(this.target, budget);
        if (left !== null) return;
        this.moving = false;
        this.yaw = this.target.yaw;
      }
      return;
    }

    if (this.state === 'loitering' || this.state === 'socializing') {
      if (this.moving) {
        const left = this.stepToward(this.target, budget);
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
      if (this.stepToward(this.target, budget) !== null) return;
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
        const left = this.stepToward(this.target, budget);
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
      const left = this.stepToward(this.target, budget);
      if (left !== null) return;
      budget = 0;
      this.moving = false;
      this.yaw = this.target.yaw;
      this.state = 'collecting_ballot';
      this.stateTimer = this.timings.ballotCollectionDuration;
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
        const left = this.stepToward(this.target, budget);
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
        this.moving = true;
      }

      if (this.moving) {
        const left = this.stepToward(this.target, budget);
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

    // 11. Leaving polling area (or legacy leaving): walk exit route to off-screen despawn point
    if (this.state === 'leaving_polling_area' || this.state === 'leaving') {
      while (budget > 0) {
        const point = this.route[this.routeIndex];
        if (!point) break;
        const left = this.stepToward(point, budget);
        if (left !== null) return;
        budget -= this.lastStepUsed;
        this.routeIndex += 1;
        if (this.routeIndex >= this.route.length) {
          this.state = 'departed';
          this.moving = false;
          return;
        }
      }
      return;
    }

    // 12. Staying to observe: walk to observation pose and remain there
    if (this.state === 'staying_to_observe') {
      if (!this.moving) return;
      const left = this.stepToward(this.target, budget);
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
    this.state = this.initialState;
    this.moving = false;
    this.hasBallot = false;
    this.hasVoted = false;
    this.isAccredited = false;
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
    this.moving = this.x !== this.target.x || this.z !== this.target.z;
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
      this.target = this.journeyContext.observationPose;
      this.route = [];
      this.routeIndex = 0;
      this.moving = this.x !== this.target.x || this.z !== this.target.z;
    } else if (this.postVoteChoice === 'socialize') {
      this.state = 'socializing';
      this.target = this.journeyContext.observationPose;
      this.route = [];
      this.routeIndex = 0;
      this.moving = this.x !== this.target.x || this.z !== this.target.z;
      this.stateTimer = 30;
    } else {
      this.state = 'loitering';
      this.target = this.journeyContext.observationPose;
      this.route = [];
      this.routeIndex = 0;
      this.moving = this.x !== this.target.x || this.z !== this.target.z;
      this.stateTimer = 40;
    }
  }

  /**
   * Moves up to `max` metres toward `to`. Returns null if it arrived (and
   * snapped exactly onto it), otherwise the metres still to go.
   */
  private stepToward(to: Point2, max: number): number | null {
    const dx = to.x - this.x;
    const dz = to.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= max) {
      this.x = to.x;
      this.z = to.z;
      this.lastStepUsed = dist;
      return null;
    }
    this.x += (dx / dist) * max;
    this.z += (dz / dist) * max;
    this.yaw = Math.atan2(dx, dz);
    this.lastStepUsed = max;
    return dist - max;
  }
}
