import { NpcRoster } from './NpcRoster';
import { TypedEmitter } from '../core/TypedEmitter';
import type { QueueSystem } from '../election/queue/QueueSystem';
import {
  type Point2,
  type Pose,
  type PostVoteChoice,
  type PostVoteIntention,
  type CivilianPresenceState,
  type CivilianState,
  Civilian,
} from './Civilian';
import {
  type PollingStationPoses,
  getArrivalOutsidePoints,
  getEntranceRouteTo,
  getObservationPoses,
  getPollingStationPoses,
  getTurnAwayRoute,
  getVoterExitRoute,
  getVoterObservationRoute,
} from '../world/markers';
import { hashString, RngStream } from '../investigation/rng';

export interface PostVoteDistributionConfig {
  readonly immediate: number;
  readonly temporaryStay: number;
  readonly longStay: number;
  readonly leaveAndReturn: number;
}

export const DEFAULT_POST_VOTE_DISTRIBUTION: PostVoteDistributionConfig = {
  immediate: 0.10,
  temporaryStay: 0.25,
  longStay: 0.40,
  leaveAndReturn: 0.25,
};

export interface CivilianSummaryInfo {
  readonly id: string;
  readonly stableId: string;
  readonly role: string;
  readonly state: CivilianState;
  readonly presence: CivilianPresenceState;
  readonly hasVoted: boolean;
  readonly intention: PostVoteIntention;
  readonly dwellDeadline: number;
  readonly returnAt: number | null;
  readonly hasReturned: boolean;
}

export interface PopulationSummary {
  readonly assigned: {
    readonly immediate: number;
    readonly temporaryStay: number;
    readonly longStay: number;
    readonly leaveAndReturn: number;
  };
  readonly active: {
    readonly total: number;
    readonly unvoted: number;
    readonly postVote: number;
    readonly observers: number;
    readonly social: number;
    readonly loitering: number;
    readonly returning: number;
  };
  readonly away: {
    readonly temporarilyAway: number;
    readonly permanentlyGone: number;
    readonly deferredReturns: number;
  };
  readonly queue: {
    readonly length: number;
    readonly pendingArrivals: number;
    readonly joinLimit: number;
    readonly isClosed: boolean;
  };
  readonly caps: {
    readonly maxTotalCivilians: number;
    readonly maxPostVoteCivilians: number;
    readonly reservedQueueThroughput: number;
  };
  readonly civilians: readonly CivilianSummaryInfo[];
}

export interface PollingPopulationDirectorConfig {
  readonly initialVoters: number;
  readonly minActiveVoters: number;
  readonly maxActiveVoters: number;
  readonly arrivalIntervalSeconds: readonly [number, number];
  readonly longPauseProbability?: number;
  readonly longPauseSeconds?: readonly [number, number];
  readonly arrivalBurstProbability: number;
  readonly maxQueueSize: number;
  readonly maxTotalCivilians: number;
  readonly leaveProbability: number;
  readonly observeProbability: number;
  readonly socializeProbability: number;
  readonly standAloneProbability: number;
  readonly preVotePauseProbability?: number;
  /** How many more voters turn up (and are turned away) after the line has closed. Default 2. */
  readonly lateArrivalsAfterCutoff?: number;
  readonly postVoteDistribution?: PostVoteDistributionConfig;
  readonly reservedQueueThroughput?: number;
  readonly maxPostVoteCivilians?: number;
}

export interface SocialGroup {
  readonly id: string;
  readonly center: Point2;
  readonly members: Civilian[];
  timer: number;
  readonly maxDuration: number;
}

export interface PopulationSnapshot {
  readonly totalCivilians: number;
  readonly queuedVoters: number;
  readonly activeVoters: number;
  readonly observers: number;
  readonly socialCivilians: number;
  readonly loiteringCivilians: number;
  readonly arrivingCivilians: number;
  readonly socialGroupsCount: number;
  readonly isPaused: boolean;
  readonly maxTotalCivilians: number;
  /** Voters walking in who have not yet been given a queue slot. */
  readonly pendingArrivals: number;
  /** Seconds since the last arrival. */
  readonly arrivalTimerSeconds: number;
  /** Seconds between the last arrival and the next one (including any queue-based slowing). */
  readonly nextArrivalSeconds: number;
  readonly activeUnvotedCount?: number;
  readonly activePostVoteCount?: number;
  readonly temporarilyAwayCount?: number;
  readonly returningCount?: number;
}

export interface PollingPopulationDirectorOptions {
  readonly runSeed?: string;
  readonly nowSeconds?: () => number;
  readonly queue: QueueSystem;
  readonly config: PollingPopulationDirectorConfig;
  readonly stations?: PollingStationPoses;
  readonly exitRoute?: readonly Point2[];
  readonly observationPoses?: readonly Pose[];
  /**
   * Arrival pressure (from the difficulty profile), read on every scheduling decision. Scales gaps and the
   * odds of a lull or a close pair; it never raises `maxTotalCivilians` or the queue size.
   */
  readonly arrivalPressure?: () => ArrivalPressure;
  /** The crowd's mood, read live. Defaults to neutral. */
  readonly mood?: () => PopulationMood;
}

/**
 * What the crowd's mood does to the people at the polling unit (from `CrowdMood`, read live). The neutral
 * value changes nothing. These only nudge what voters do around the line; who may vote and the order of the
 * line are never touched, and nobody who is already in the line is ever turned away.
 */
export interface PopulationMood {
  readonly postVoteWeights: { readonly leave: number; readonly observe: number; readonly socialize: number; readonly stand_alone: number };
  /** Chance a voter who has not joined the line goes home instead. */
  readonly turnAwayChance: number;
  /** Scales how long people linger (> 1 = longer). */
  readonly idleDwellScale: number;
}

export const NEUTRAL_POPULATION_MOOD: PopulationMood = {
  postVoteWeights: { leave: 1, observe: 1, socialize: 1, stand_alone: 1 },
  turnAwayChance: 0,
  idleDwellScale: 1,
};

export interface ArrivalPressure {
  /** > 1 shortens gaps between arrivals. */
  readonly arrivalPressureMultiplier: number;
  readonly longPauseMultiplier: number;
  readonly arrivalBurstMultiplier: number;
}

const NEUTRAL_PRESSURE: ArrivalPressure = { arrivalPressureMultiplier: 1, longPauseMultiplier: 1, arrivalBurstMultiplier: 1 };

export interface PopulationDirectorEvents {
  civilianArrived: { readonly id: string };
  civilianQueued: { readonly id: string };
  /** A voter who had not joined the line decided to go home. */
  civilianDiscouraged: { readonly id: string };
  civilianDeparted: { readonly id: string };
  civilianReturned: { readonly id: string };
  groupFormed: { readonly id: string; readonly memberCount: number };
  groupDissolved: { readonly id: string };
  countingSeamTriggered: Record<string, never>;
  changed: Record<string, never>;
}

/** Road-side spawn points: the `arrivalOutside` route markers. */
const DEFAULT_ARRIVAL_POINTS: readonly Pose[] = getArrivalOutsidePoints();

/** Closest an arrival may spawn to another person. */
const SPAWN_CLEARANCE = 1.6;

export const SOCIAL_ANCHORS: readonly Point2[] = [
  { x: -6.5, z: 2.2 }, // Under shade tree
  { x: -3.5, z: 7.0 }, // Courtyard bystander area
  { x: 9.0, z: 4.5 }, // East perimeter
  { x: -5.0, z: -10.5 }, // School veranda
];

export const LOITER_SPOTS: readonly Pose[] = [
  { x: -6.8, z: 0.8, yaw: Math.PI * 0.3 }, // Tree bench
  { x: -3.5, z: 6.0, yaw: Math.PI * 0.1 }, // Courtyard edge
  { x: 8.5, z: 6.5, yaw: -Math.PI * 0.3 }, // East boundary wall
  { x: -5.0, z: -11.0, yaw: -Math.PI * 0.1 }, // School veranda
];

/** Distance from the queue approach point within which an arriving voter counts as having arrived. */
const APPROACH_RADIUS = 1.3;

/**
 * Manages autonomous, player-independent population flow at the polling unit.
 * Coordinates civilian arrivals, queue replenishment, post-vote dispersion,
 * conversational social grouping, and performance caps.
 */
/** A person who cut the player off comes back after about 45 fictional minutes (Prompt 43). */
export const WITHDRAW_RETURN_SECONDS = 2700;

export class PollingPopulationDirector {
  readonly events = new TypedEmitter<PopulationDirectorEvents>();
  readonly roster: NpcRoster;
  private readonly nowSeconds: () => number;
  private nextRoutineCheck = 0;
  private readonly absent = new Map<string, { civilian: Civilian; returnAt: number | null }>();
  private readonly config: PollingPopulationDirectorConfig;
  private readonly queue: QueueSystem;
  private readonly stations: PollingStationPoses;
  private readonly exitRoute: readonly Point2[];
  private readonly observationPoses: readonly Pose[];

  private readonly _civilians: Civilian[] = [];
  private readonly socialGroups: SocialGroup[] = [];

  private runSeedValue: string;
  /** The run seed (from the investigation scenario owner); drives intentions, dwell, returns and roster ids. */
  get runSeed(): string {
    return this.runSeedValue;
  }
  private readonly assignedIntentions = new Map<string, PostVoteIntention>();
  private readonly forcedIntentions = new Map<string, { intention: PostVoteIntention; dwellSeconds?: number; returnAtSeconds?: number }>();
  /** People who cut the player off (Prompt 43) and should walk away once nothing else holds them: body id -> return delay. */
  private readonly withdrawals = new Map<string, number>();
  private readonly departureCooldowns = new Map<string, number>();
  private deferredReturnCount = 0;

  private readonly arrivalPressure: () => ArrivalPressure;
  private readonly mood: () => PopulationMood;
  /** Voters who have already had their one chance to turn back (so it is decided once, not every frame). */
  private readonly turnAwayDecided = new Set<string>();
  private arrivalTimer = 0;
  private nextArrivalInterval = 5;
  private idCounter = 10;
  /** True when the next arrival was scheduled as the second of a close pair. */
  private burstScheduled = false;
  private paused = false;
  /** Voters still to arrive and be turned away, counted down while the line is closed. */
  private lateArrivalsLeft = 0;
  private sawClosedLine = false;

  constructor(options: PollingPopulationDirectorOptions) {
    this.runSeedValue = options.runSeed ?? 'polling-unit-1';
    this.roster = new NpcRoster(this.runSeed);
    this.nowSeconds = options.nowSeconds ?? (() => 0);
    this.queue = options.queue;
    this.config = options.config;
    this.stations = options.stations ?? getPollingStationPoses();
    this.exitRoute = options.exitRoute ?? getVoterExitRoute();
    this.observationPoses = options.observationPoses ?? getObservationPoses();
    this.arrivalPressure = options.arrivalPressure ?? (() => NEUTRAL_PRESSURE);
    this.mood = options.mood ?? (() => NEUTRAL_POPULATION_MOOD);

    this.nextArrivalInterval = this.randomRange(
      this.config.arrivalIntervalSeconds[0],
      this.config.arrivalIntervalSeconds[1],
    );

    // People released from the line get the same post-vote rules as everyone else (scenario schedules included).
    this.queue.setPostVoteHandler((c) => this.handlePostVote(c));
    this.seedInitialPopulation();
  }

  get civilians(): readonly Civilian[] {
    return this._civilians;
  }

  get isPaused(): boolean {
    return this.paused;
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  get activeUnvotedCount(): number {
    return this._civilians.filter((c) => !c.hasVoted && c.state !== 'departed').length;
  }

  get activePostVoteCount(): number {
    return this._civilians.filter((c) => c.hasVoted && c.state !== 'departed').length;
  }

  get deferredReturns(): number {
    return this.deferredReturnCount;
  }

  getSnapshot(): PopulationSnapshot {
    let queued = 0;
    let activeVoters = 0;
    let observers = 0;
    let social = 0;
    let loitering = 0;
    let arriving = 0;

    for (const c of this._civilians) {
      if (c.state === 'queued' || c.state === 'moving_forward') queued++;
      else if (
        c.state === 'at_accreditation' ||
        c.state === 'being_accredited' ||
        c.state === 'accredited' ||
        c.state === 'collecting_ballot' ||
        c.state === 'walking_to_voting_area' ||
        c.state === 'voting_privately' ||
        c.state === 'walking_to_ballot_box' ||
        c.state === 'casting_ballot' ||
        c.state === 'post_vote'
      ) {
        activeVoters++;
      } else if (c.state === 'staying_to_observe') observers++;
      else if (c.state === 'socializing') social++;
      else if (c.state === 'loitering') loitering++;
      else if (c.state === 'arriving') arriving++;
    }

    return {
      totalCivilians: this._civilians.filter((c) => c.state !== 'departed').length,
      queuedVoters: queued,
      activeVoters,
      observers,
      socialCivilians: social,
      loiteringCivilians: loitering,
      arrivingCivilians: arriving,
      socialGroupsCount: this.socialGroups.length,
      isPaused: this.paused,
      maxTotalCivilians: this.config.maxTotalCivilians,
      pendingArrivals: this.pendingArrivals,
      arrivalTimerSeconds: this.arrivalTimer,
      nextArrivalSeconds: this.nextArrivalInterval,
      activeUnvotedCount: this.activeUnvotedCount,
      activePostVoteCount: this.activePostVoteCount,
      temporarilyAwayCount: this.absent.size,
      returningCount: this._civilians.filter((c) => c.hasReturned && c.isMoving).length,
    };
  }

  getPopulationSummary(): PopulationSummary {
    const assigned = { immediate: 0, temporaryStay: 0, longStay: 0, leaveAndReturn: 0 };
    for (const c of this._civilians) {
      const intention = c.postVoteIntention;
      if (intention === 'immediate') assigned.immediate++;
      else if (intention === 'temporary_stay') assigned.temporaryStay++;
      else if (intention === 'long_stay') assigned.longStay++;
      else if (intention === 'leave_and_return') assigned.leaveAndReturn++;
    }
    for (const entry of this.absent.values()) {
      const intention = entry.civilian.postVoteIntention;
      if (intention === 'immediate') assigned.immediate++;
      else if (intention === 'temporary_stay') assigned.temporaryStay++;
      else if (intention === 'long_stay') assigned.longStay++;
      else if (intention === 'leave_and_return') assigned.leaveAndReturn++;
    }

    let unvoted = 0;
    let postVote = 0;
    let observers = 0;
    let social = 0;
    let loitering = 0;
    let returning = 0;

    const civilianInfos: CivilianSummaryInfo[] = [];

    for (const c of this._civilians) {
      if (c.state === 'departed') continue;
      if (c.hasVoted) postVote++;
      else unvoted++;

      if (c.state === 'staying_to_observe') observers++;
      else if (c.state === 'socializing') social++;
      else if (c.state === 'loitering') loitering++;
      if (c.hasReturned && c.isMoving) returning++;

      civilianInfos.push({
        id: c.id,
        stableId: this.roster.idForBody(c.id) ?? c.id,
        role: this.roster.get(this.roster.idForBody(c.id) ?? '')?.profile.roleId ?? 'voter',
        state: c.state,
        presence: c.presenceState,
        hasVoted: c.hasVoted,
        intention: c.postVoteIntention,
        dwellDeadline: c.dwellDeadline,
        returnAt: c.returnAt,
        hasReturned: c.hasReturned,
      });
    }

    let temporarilyAway = 0;
    let permanentlyGone = 0;
    for (const [id, entry] of this.absent.entries()) {
      if (entry.returnAt !== null) temporarilyAway++;
      else permanentlyGone++;

      civilianInfos.push({
        id: entry.civilian.id,
        stableId: id,
        role: this.roster.get(id)?.profile.roleId ?? 'voter',
        state: entry.civilian.state,
        presence: entry.civilian.presenceState,
        hasVoted: entry.civilian.hasVoted,
        intention: entry.civilian.postVoteIntention,
        dwellDeadline: entry.civilian.dwellDeadline,
        returnAt: entry.civilian.returnAt,
        hasReturned: entry.civilian.hasReturned,
      });
    }

    return {
      assigned,
      active: {
        total: this.activeCount,
        unvoted,
        postVote,
        observers,
        social,
        loitering,
        returning,
      },
      away: {
        temporarilyAway,
        permanentlyGone,
        deferredReturns: this.deferredReturnCount,
      },
      queue: {
        length: this.queue.length,
        pendingArrivals: this.pendingArrivals,
        joinLimit: this.joinLimit,
        isClosed: this.queue.isClosed,
      },
      caps: {
        maxTotalCivilians: this.config.maxTotalCivilians,
        maxPostVoteCivilians: this.config.maxPostVoteCivilians ?? 12,
        reservedQueueThroughput: this.config.reservedQueueThroughput ?? 5,
      },
      civilians: civilianInfos,
    };
  }

  getAssignedIntention(id: string): PostVoteIntention {
    const forced = this.forcedIntentions.get(id);
    if (forced) return forced.intention;
    const cached = this.assignedIntentions.get(id);
    if (cached) return cached;

    const hash = hashString(`${this.runSeed}::post_vote_intention::${id}`);
    const rng = new RngStream(hash);
    const r = rng.next();
    const dist = this.config.postVoteDistribution ?? DEFAULT_POST_VOTE_DISTRIBUTION;
    const pImm = dist.immediate;
    const pTemp = pImm + dist.temporaryStay;
    const pLong = pTemp + dist.longStay;

    let intention: PostVoteIntention;
    if (r < pImm) {
      intention = 'immediate';
    } else if (r < pTemp) {
      intention = 'temporary_stay';
    } else if (r < pLong) {
      intention = 'long_stay';
    } else {
      intention = 'leave_and_return';
    }

    this.assignedIntentions.set(id, intention);
    return intention;
  }

  /**
   * Builds an immediately active, believable initial distribution across the polling unit:
   * several queued, one at accreditation, one in booth/ballot collection,
   * observers under shade, and a small social group.
   */
  seedInitialPopulation(): void {
    this.socialGroups.length = 0;
    this._civilians.length = 0;

    // 1. Queue occupants. The queue owns the opening line (civ_01..N): use those very objects, so there is
    // one civilian per id and the one on screen is the one being simulated. Only if the queue starts
    // empty does the director create and enqueue its own.
    const wanted = Math.min(3, this.config.maxQueueSize - 1);
    const standing = [...this.queue.initialCivilians];
    for (const civ of standing) {
      civ.postVoteIntention = this.getAssignedIntention(civ.id);
      this._civilians.push(civ);
    }
    for (let i = standing.length; i < wanted; i++) {
      const slotPose = this.queue.slotPose(i);
      const civId = `civ_${String(i + 1).padStart(2, '0')}`;
      const civ = new Civilian(civId, slotPose, {
        initialState: 'queued',
        postVoteChoice: this.pickPostVoteChoice(),
        postVoteIntention: this.getAssignedIntention(civId),
      });
      this._civilians.push(civ);
      this.queue.registerCivilian(civ);
      this.queue.joinCivilian(civ);
    }

    // 2. Civilian currently at accreditation station
    const accCivilian = new Civilian('civ_04', this.stations.accreditation, {
      initialState: 'being_accredited',
      postVoteChoice: this.pickPostVoteChoice(),
      postVoteIntention: this.getAssignedIntention('civ_04'),
    });
    accCivilian.stateTimer = 1.5;
    accCivilian.attachJourney(this.createJourneyContext(accCivilian));
    this.queue.claimStation('accreditation', accCivilian.id);
    this._civilians.push(accCivilian);
    this.queue.registerCivilian(accCivilian);

    // 3. Civilian collecting ballot or at booth
    const boothCivilian = new Civilian('civ_05', this.stations.votingBooth, {
      initialState: 'voting_privately',
      postVoteChoice: this.pickPostVoteChoice(),
      postVoteIntention: this.getAssignedIntention('civ_05'),
    });
    boothCivilian.hasBallot = true;
    boothCivilian.isAccredited = true;
    boothCivilian.stateTimer = 2.0;
    boothCivilian.attachJourney(this.createJourneyContext(boothCivilian));
    this.queue.claimStation('voting_booth', boothCivilian.id);
    this._civilians.push(boothCivilian);
    this.queue.registerCivilian(boothCivilian);

    // 4. Post-vote observer under tree shade
    const obsPose = this.observationPoses[0] ?? { x: -6.5, z: 2.5, yaw: Math.PI * 0.25 };
    const observer = new Civilian('civ_06', obsPose, {
      initialState: 'staying_to_observe',
      postVoteChoice: 'observe',
      postVoteIntention: 'long_stay',
    });
    observer.hasVoted = true;
    observer.isAccredited = true;
    observer.dwellDeadline = Infinity;
    this._civilians.push(observer);
    this.queue.registerCivilian(observer);

    // 5. Small conversational group (2 civilians chatting in courtyard)
    const groupAnchor = SOCIAL_ANCHORS[1] ?? { x: -3.5, z: 7.0 };
    const civA = new Civilian('civ_07', { x: groupAnchor.x - 0.7, z: groupAnchor.z, yaw: 0 }, {
      initialState: 'socializing',
    });
    const civB = new Civilian('civ_08', { x: groupAnchor.x + 0.7, z: groupAnchor.z, yaw: Math.PI }, {
      initialState: 'socializing',
    });
    this._civilians.push(civA, civB);
    this.queue.registerCivilian(civA);
    this.queue.registerCivilian(civB);

    this.createSocialGroup([civA, civB], groupAnchor, 35);
    for (const c of this._civilians) {
      this.roster.register(c.id, c.id === 'civ_06' ? 'observer' : c.id === 'civ_07' ? 'local_resident' : c.id === 'civ_08' ? 'vendor' : 'voter');
      this.roster.updateBody(c, this.nowSeconds());
    }
    for (const id of ['official_apo_accreditation', 'official_apo_ballot', 'official_presiding_officer']) this.roster.register(id, 'official');
  }

  /**
   * Main simulation update. Advances civilian behaviors, handles new arrivals,
   * replenishes queue, maintains social groups, and recycles departed civilians.
   */
  update(dt: number): void {
    if (this.paused || !(dt > 0) || !Number.isFinite(dt)) return;

    this.updateRoutines();
    this.updateWithdrawals();
    this.updateArrivals(dt);
    this.updateCiviliansFlow(dt);
    this.updateSocialGroups(dt);
    this.cleanupDeparted();
    for (const c of this._civilians) this.roster.updateBody(c, this.nowSeconds());
  }

  /** Force one new arrival immediately (useful for dev/test). */
  forceArrival(directToQueue = false): Civilian | null {
    if (this.activeCount >= this.config.maxTotalCivilians) return null;
    return this.spawnArrivingCivilian(directToQueue);
  }

  /** Removes ambient non-queued, non-voting civilians (dev helper). */
  clearAmbientCivilians(): void {
    for (const group of [...this.socialGroups]) {
      this.dissolveGroup(group);
    }
    const toRemove = this._civilians.filter(
      (c) => c.state === 'loitering' || c.state === 'socializing' || c.state === 'staying_to_observe',
    );
    for (const c of toRemove) {
      c.state = 'departed';
    }
    this.cleanupDeparted();
    this.events.emit('changed', {});
  }

  /**
   * Full reset back to initial distribution and clear dynamic state. A new `runSeed` (a new run) re-keys roster ids,
   * personalities and post-vote intentions; without one the current seed is kept.
   */
  reset(runSeed?: string): void {
    // The line and the opening civilians belong to the queue: put them back first (idempotent), then
    // drop everyone this director added, so repeated resets never leave ghosts that are registered
    // but not on screen, or on screen but no longer simulated.
    this.queue.reset();
    const opening = new Set(this.queue.initialCivilians.map((c) => c.id));
    for (const c of this._civilians) {
      if (!opening.has(c.id)) this.queue.unregisterCivilian(c.id);
    }
    if (runSeed !== undefined && runSeed !== this.runSeedValue) {
      this.runSeedValue = runSeed;
      this.roster.reseed(runSeed);
    } else {
      this.roster.reset();
    }
    this.absent.clear();
    this.assignedIntentions.clear();
    this.forcedIntentions.clear();
    this.withdrawals.clear();
    this.departureCooldowns.clear();
    this.deferredReturnCount = 0;
    this.nextRoutineCheck = 0;
    this.idCounter = 10;
    this.arrivalTimer = 0;
    this.burstScheduled = false;
    this.lateArrivalsLeft = 0;
    this.sawClosedLine = false;
    this.turnAwayDecided.clear();
    this.nextArrivalInterval = this.randomRange(
      this.config.arrivalIntervalSeconds[0],
      this.config.arrivalIntervalSeconds[1],
    );
    this.paused = false;
    this.seedInitialPopulation();
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.queue.setPostVoteHandler(null);
    this.roster.dispose();
    this.absent.clear();
    this.assignedIntentions.clear();
    this.forcedIntentions.clear();
    this.withdrawals.clear();
    this.departureCooldowns.clear();
    this.deferredReturnCount = 0;
    this.socialGroups.length = 0;
    this._civilians.length = 0;
    this.events.clear();
  }

  // ---- internal simulation rules -----------------------------------------

  /** Low-frequency requests only. Queue/station/exception owners always finish first. */
  private updateRoutines(): void {
    const now = this.nowSeconds();
    if (now < this.nextRoutineCheck) return;
    this.nextRoutineCheck = now + 10;
    for (const record of this.roster.records()) {
      if (record.profile.roleId !== 'official') continue;
      const id = record.profile.id;
      this.roster.setAvailability(id, this.roster.present(id, now) ? 'busy' : this.roster.nextWindow(id, now) !== null ? 'away' : 'gone', now);
    }

    const mood = this.mood();
    const isTense = mood.turnAwayChance > 0;

    for (const c of this._civilians) {
      const id = this.roster.idForBody(c.id);
      if (!id || !c.hasVoted || c.hasBallot || c.isMoving || c.isHeld || c.exception || this.queue.reservedSlotOf(c.id) >= 0) continue;
      if (!['loitering', 'socializing', 'staying_to_observe'].includes(c.state)) continue;

      // Safe voluntary departure on high crowd tension / panic (infrequent decision point with hysteresis, no penalty)
      if (isTense) {
        const nextCheck = this.departureCooldowns.get(c.id) ?? 0;
        if (now >= nextCheck) {
          this.departureCooldowns.set(c.id, now + 60);
          const r = ((hashString(`${this.runSeed}::departure::${c.id}::${Math.floor(now / 60)}`) >>> 0) % 1000) / 1000;
          if (r < mood.turnAwayChance * 0.4) {
            for (const group of this.socialGroups) {
              const index = group.members.indexOf(c);
              if (index >= 0) group.members.splice(index, 1);
            }
            c.leave(this.exitRoute);
            continue;
          }
        }
      }

      const presentInRoster = this.roster.present(id, now);
      if (now < c.dwellDeadline && presentInRoster) continue;

      // Remove group membership so its later expiry cannot redirect a departing person.
      for (const group of this.socialGroups) {
        const index = group.members.indexOf(c);
        if (index >= 0) group.members.splice(index, 1);
      }
      c.leave(this.exitRoute);
    }

    for (const [id, entry] of this.absent) {
      if (entry.returnAt === null || now < entry.returnAt) continue;

      if (mood.turnAwayChance >= 0.5) {
        // Unsafe conditions: civilian chooses not to return
        entry.returnAt = null;
        this.roster.setAvailability(id, 'gone', now);
        continue;
      }

      if (!this.roster.present(id, now)) {
        entry.returnAt = this.roster.nextWindow(id, now);
        if (entry.returnAt === null) this.roster.setAvailability(id, 'gone', now);
        continue;
      }
      const maxPostVote = this.config.maxPostVoteCivilians ?? 12;
      if (this.activeCount >= this.config.maxTotalCivilians || this.activePostVoteCount >= maxPostVote) {
        this.deferredReturnCount++;
        continue;
      }
      const spawn = this.pickSpawnPoint();
      if (!spawn) {
        this.deferredReturnCount++;
        continue;
      }
      const c = entry.civilian;
      // Offstage re-entry only: no visible body is relocated. Keep voter flags and identity.
      c.x = spawn.x; c.z = spawn.z; c.yaw = spawn.yaw;
      c.hasReturned = true;
      // Back for the rest of their routine window: the step-out deadline and return time are spent, so the routine
      // check does not send them straight out again (a later departure is then ordinary and final).
      c.dwellDeadline = Infinity;
      c.returnAt = null;
      const target = c.hasVoted ? this.queue.pickObservationPose(c.id) : { ...this.queue.approachPoint(), yaw: Math.PI };
      c.walkTo(target, c.hasVoted ? 'staying_to_observe' : 'arriving', getEntranceRouteTo(spawn, target));
      this._civilians.push(c);
      this.queue.registerCivilian(c);
      this.absent.delete(id);
      this.roster.updateBody(c, now);
      this.events.emit('civilianArrived', { id: c.id });
      this.events.emit('civilianReturned', { id: c.id });
    }
  }

  private get activeCount(): number {
    return this._civilians.filter((c) => c.state !== 'departed').length;
  }

  /** Voters walking in (or waiting at the approach) who have not been given a queue slot yet. */
  private get pendingArrivals(): number {
    let n = 0;
    for (const c of this._civilians) {
      if (c.state === 'arriving' && this.queue.reservedSlotOf(c.id) < 0) n++;
    }
    return n;
  }

  /** The line holds one place back for the player until the player has joined. */
  private get joinLimit(): number {
    return this.queue.isPlayerQueued ? this.queue.capacity : this.queue.capacity - 1;
  }

  /**
   * Arrival pacing. One voter at a time, with irregular gaps:
   * - a normal gap is drawn from `arrivalIntervalSeconds`;
   * - sometimes a long lull (`longPauseSeconds`);
   * - occasionally a second voter follows a few seconds after the first;
   * - the longer the line (counting voters already walking in), the longer the gap;
   * - when the line is full, arrivals stop, and the clock restarts once there is room.
   */
  private updateArrivals(dt: number): void {
    if (this.activeCount >= this.config.maxTotalCivilians) return;

    // After the line closes only a couple of late voters turn up (and are turned away); then it goes quiet.
    if (this.queue.isClosed) {
      if (!this.sawClosedLine) {
        this.sawClosedLine = true;
        this.lateArrivalsLeft = this.config.lateArrivalsAfterCutoff ?? 2;
      }
      if (this.lateArrivalsLeft <= 0) return;
    } else {
      this.sawClosedLine = false;
    }

    const load = this.queue.length + this.pendingArrivals;
    if (load >= this.joinLimit) {
      this.arrivalTimer = 0;
      return;
    }

    this.arrivalTimer += dt;
    if (this.arrivalTimer < this.nextArrivalInterval) return;

    // Don't drop someone on top of another person at the road.
    if (!this.spawnArrivingCivilian()) return;
    this.arrivalTimer = 0;
    if (this.queue.isClosed) this.lateArrivalsLeft -= 1;
    const pressure = this.arrivalPressure();

    if (this.burstScheduled) {
      // That was the second of a pair: back to a normal gap.
      this.burstScheduled = false;
    } else if (load < 4 && Math.random() < Math.min(1, this.config.arrivalBurstProbability * pressure.arrivalBurstMultiplier)) {
      this.burstScheduled = true;
      this.nextArrivalInterval = this.randomRange(3.5, 7);
      return;
    }

    let interval = this.randomRange(this.config.arrivalIntervalSeconds[0], this.config.arrivalIntervalSeconds[1]);
    const longPauseProb = Math.min(1, (this.config.longPauseProbability ?? 0.25) * pressure.longPauseMultiplier);
    if (this.config.longPauseSeconds && Math.random() < longPauseProb) {
      interval = this.randomRange(this.config.longPauseSeconds[0], this.config.longPauseSeconds[1]);
    }
    // Slow further as the line builds: nothing extra up to 3 in line, +25% for each one beyond.
    interval *= 1 + 0.25 * Math.max(0, load + 1 - 3);
    this.nextArrivalInterval = interval / Math.max(0.25, pressure.arrivalPressureMultiplier);
  }

  /** The road-side spawn point with room around it, preferring the round-robin choice. Null if all are crowded. */
  private pickSpawnPoint(): Pose | null {
    for (let k = 0; k < DEFAULT_ARRIVAL_POINTS.length; k++) {
      const p = DEFAULT_ARRIVAL_POINTS[(this.idCounter + 1 + k) % DEFAULT_ARRIVAL_POINTS.length]!;
      const crowded = this._civilians.some(
        (c) => c.state !== 'departed' && Math.hypot(c.x - p.x, c.z - p.z) < SPAWN_CLEARANCE,
      );
      if (!crowded && !this.queue.playerNear(p.x, p.z, SPAWN_CLEARANCE)) return p;
    }
    return null;
  }

  private spawnArrivingCivilian(directToQueue = false): Civilian | null {
    if (this.roster.size >= this.roster.capacity) return null;
    const spawnPoint = this.pickSpawnPoint();
    if (!spawnPoint) return null;
    const id = `civ_${++this.idCounter}`;
    this.roster.register(id);

    const civ = new Civilian(id, spawnPoint, {
      initialState: 'arriving',
      postVoteChoice: this.pickPostVoteChoice(),
      postVoteIntention: this.getAssignedIntention(id),
    });

    const preVotePauseProb = this.config.preVotePauseProbability ?? 0.15;
    const shouldPause = !directToQueue && Math.random() < preVotePauseProb;
    const approach = this.queue.approachPoint();

    if (shouldPause) {
      // Walks to an outer loiter spot before voting via gate route
      const loiter = this.queue.pickStandingSpot(civ.id, LOITER_SPOTS, this.idCounter);
      const route = getEntranceRouteTo(spawnPoint, loiter);
      civ.walkTo(loiter, 'loitering', route);
      civ.stateTimer = this.randomRange(12, 22) * this.dwell();
    } else {
      // Walks, via the gate, to the queue approach behind the last slot; a slot is given on arrival there.
      const route = getEntranceRouteTo(spawnPoint, approach);
      civ.walkTo({ ...approach, yaw: Math.PI }, 'arriving', route);
    }

    this._civilians.push(civ);
    this.queue.registerCivilian(civ);
    this.events.emit('civilianArrived', { id: civ.id });
    this.events.emit('changed', {});
    return civ;
  }

  private updateCiviliansFlow(_dt: number): void {
    const approach = this.queue.approachPoint();
    for (const civ of this._civilians) {
      // A civilian taking part in a procedural scenario is looked after by that scenario.
      if (civ.exception) continue;
      if (civ.hasVoted && this.roster.protectedNow(civ.id, this.nowSeconds())) continue;
      if (civ.state === 'arriving') {
        if (this.queue.reservedSlotOf(civ.id) >= 0) continue;
        // Arrived at the approach: either standing there, or held up by the voter in front of them.
        const near = Math.hypot(civ.x - approach.x, civ.z - approach.z) <= APPROACH_RADIUS;
        if (near && (!civ.isMoving || civ.blockedBy !== null)) {
          // The line has closed: they are not added, and walk back out to the road.
          if (this.queue.isClosed) {
            civ.leave(getTurnAwayRoute());
            continue;
          }
          // A worried crowd puts some people off: they turn back at the gate, before they are in the line.
          if (this.decidesToTurnBack(civ)) continue;
          // Only the voter nearest the line may enter. Let the previous entrant
          // clear the approach before the next reservation is made.
          const tailId = this.queue.order.at(-1);
          const tail = tailId && this.queue.getCivilian(tailId);
          if (tail && tail.z > civ.z - tail.radius - civ.radius) continue;
          if (this._civilians.some(other => other.state === 'arriving' && other.z < civ.z &&
            Math.hypot(other.x - approach.x, other.z - approach.z) <= APPROACH_RADIUS)) continue;
          if (this.queue.length < this.joinLimit && this.queue.canJoinCivilian()) {
            // Given the next free slot behind the current last occupant (the player counts as one).
            this.queue.joinCivilian(civ);
            this.events.emit('civilianQueued', { id: civ.id });
          } else {
            // No room yet: wait where they are. Slots are never shared or skipped.
            civ.stopMoving();
          }
        }
      } else if (civ.state === 'loitering') {
        // If loitering pre-vote civilian's pause timer expired, head to queue
        if (!civ.hasVoted && civ.stateTimer <= 0 && !civ.isMoving) {
          if (this.decidesToTurnBack(civ)) continue;
          civ.walkTo({ ...approach, yaw: Math.PI }, 'arriving');
        } else if (civ.hasVoted && civ.stateTimer <= 0 && !civ.isMoving) {
          const now = this.nowSeconds();
          if (civ.postVoteIntention === 'immediate' || now >= civ.dwellDeadline) {
            civ.walkTo(
              { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
              'leaving_polling_area',
              this.exitRoute,
            );
          } else {
            // Cycle activity
            const openGroup = this.socialGroups.find((g) => g.members.length < 4);
            if (openGroup && Math.random() < 0.35) {
              this.joinSocialGroup(openGroup, civ);
            } else if (Math.random() < 0.65) {
              const obsPose = this.queue.pickObservationPose(civ.id);
              civ.walkTo(obsPose, 'staying_to_observe', getVoterObservationRoute(obsPose));
            } else {
              const spot = this.queue.pickStandingSpot(civ.id, LOITER_SPOTS, this.idCounter);
              civ.walkTo(spot, 'loitering', getVoterObservationRoute(spot));
              civ.stateTimer = this.randomRange(25, 45) * this.dwell();
            }
          }
        }
      }
    }
  }

  private updateSocialGroups(dt: number): void {
    for (let i = this.socialGroups.length - 1; i >= 0; i--) {
      const group = this.socialGroups[i]!;
      group.timer += dt;
      if (group.timer >= group.maxDuration) {
        this.dissolveGroup(group);
        this.socialGroups.splice(i, 1);
      }
    }
  }

  private createSocialGroup(members: Civilian[], center: Point2, duration?: number): SocialGroup {
    const id = `group_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const group: SocialGroup = {
      id,
      center,
      members,
      timer: 0,
      maxDuration: (duration ?? this.randomRange(25, 45)) * this.dwell(),
    };

    const count = members.length;
    const radius = 0.85;

    for (let i = 0; i < count; i++) {
      const civ = members[i]!;
      const angle = (i / count) * Math.PI * 2;
      const targetX = center.x + Math.cos(angle) * radius;
      const targetZ = center.z + Math.sin(angle) * radius;
      const facingYaw = Math.atan2(center.x - targetX, center.z - targetZ);

      civ.walkTo({ x: targetX, z: targetZ, yaw: facingYaw }, 'socializing');
      civ.stateTimer = group.maxDuration;
    }

    this.socialGroups.push(group);
    this.events.emit('groupFormed', { id, memberCount: count });
    this.events.emit('changed', {});
    return group;
  }

  private dissolveGroup(group: SocialGroup): void {
    const now = this.nowSeconds();
    for (const member of group.members) {
      if (member.hasVoted && this.roster.protectedNow(member.id, now)) {
        member.walkTo(this.queue.pickObservationPose(member.id), 'staying_to_observe');
        continue;
      }
      if (!member.hasVoted) {
        // Intending voter heads to the queue
        member.walkTo({ ...this.queue.approachPoint(), yaw: Math.PI }, 'arriving');
      } else {
        // Post-vote member departs or continues post-vote activities
        if (member.postVoteIntention === 'immediate' || now >= member.dwellDeadline) {
          member.walkTo(
            { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
            'leaving_polling_area',
            this.exitRoute,
          );
        } else {
          if (Math.random() < 0.65) {
            const obsPose = this.queue.pickObservationPose(member.id);
            member.walkTo(obsPose, 'staying_to_observe', getVoterObservationRoute(obsPose));
          } else {
            const spot = this.queue.pickStandingSpot(member.id, LOITER_SPOTS, this.idCounter);
            member.walkTo(spot, 'loitering', getVoterObservationRoute(spot));
            member.stateTimer = this.randomRange(25, 45) * this.dwell();
          }
        }
      }
    }
    this.events.emit('groupDissolved', { id: group.id });
    this.events.emit('changed', {});
  }

  private cleanupDeparted(): void {
    for (let i = this._civilians.length - 1; i >= 0; i--) {
      const civ = this._civilians[i]!;
      if (civ.state === 'departed') {
        this.roster.updateBody(civ, this.nowSeconds());
        const id = this.roster.idForBody(civ.id)!;
        const returnAt = civ.returnAt !== null ? civ.returnAt : this.roster.nextWindow(id, this.nowSeconds());
        this.absent.set(id, { civilian: civ, returnAt });
        this.queue.unregisterCivilian(civ.id);
        this._civilians.splice(i, 1);
        this.events.emit('civilianDeparted', { id: civ.id });
        this.events.emit('changed', {});
      }
    }
  }

  private createJourneyContext(civilian: Civilian) {
    const obsIndex = this._civilians.indexOf(civilian) >= 0
      ? this._civilians.indexOf(civilian) % this.observationPoses.length
      : 0;
    const observationPose = this.observationPoses[obsIndex] ?? { x: -6.5, z: 2.5, yaw: 0 };
    const observationRoute = getVoterObservationRoute(observationPose);

    return {
      stations: this.stations,
      exitRoute: this.exitRoute,
      observationPose,
      pickObservationPose: (id: string) => this.queue.pickObservationPose(id),
      observationRoute,
      isStationAvailable: (st: any, cid: string) => this.queue.isStationAvailable(st, cid),
      claimStation: (st: any, cid: string) => this.queue.claimStation(st, cid),
      releaseStation: (st: any, cid: string) => this.queue.releaseStation(st, cid),
      onPostVote: (c: Civilian) => this.handlePostVote(c),
    };
  }

  /** A conversation spot nobody is already standing at, so a new group never forms on top of someone. */
  private pickSocialAnchor(civilianId: string): Point2 {
    const others = this.queue.civilians.filter(
      (c) => c.id !== civilianId && (c.state === 'staying_to_observe' || c.state === 'loitering' || c.state === 'socializing'),
    );
    const n = SOCIAL_ANCHORS.length;
    for (let k = 0; k < n; k++) {
      const anchor = SOCIAL_ANCHORS[(this.idCounter + k) % n]!;
      if (!others.some((c) => Math.hypot(c.destination.x - anchor.x, c.destination.z - anchor.z) < 2.2)) return anchor;
    }
    return SOCIAL_ANCHORS[this.idCounter % n]!;
  }

  private handlePostVote(civilian: Civilian): void {
    const now = this.nowSeconds();
    civilian.depositTime = now;

    // What people do after voting follows how the crowd feels right now
    if (!this.isNeutralWeights(this.mood().postVoteWeights)) {
      civilian.postVoteChoice = this.pickPostVoteChoice();
    }

    const forced = this.forcedIntentions.get(civilian.id);
    let intention = forced?.intention;
    if (!intention) {
      if (civilian.postVoteChoice === 'leave') {
        intention = 'immediate';
      } else {
        intention = civilian.postVoteIntention ?? this.getAssignedIntention(civilian.id);
        if (intention === 'immediate') {
          // Explicit non-leave postVoteChoice assigned (e.g. tests or mood override)
          intention = 'temporary_stay';
        }
      }
    }
    civilian.postVoteIntention = intention;

    const id = this.roster.idForBody(civilian.id);

    if (intention === 'immediate') {
      civilian.postVoteChoice = 'leave';
      const exitDelay = forced?.dwellSeconds ?? 8;
      civilian.dwellDeadline = now + exitDelay;
      civilian.returnAt = null;
      if (id) {
        this.roster.setRoutine(id, { protected: false, windows: [{ from: 0, until: now + exitDelay + 4 }] });
      }
      civilian.walkTo(
        { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
        'leaving_polling_area',
        this.exitRoute,
      );
      return;
    }

    if (intention === 'temporary_stay') {
      // 30–60 fictional minutes (1800–3600 clock seconds) scaled by mood dwell
      const hash = ((hashString(`${this.runSeed}::dwell::${civilian.id}`) >>> 0) % 1000) / 1000;
      const dwellMinutes = forced?.dwellSeconds !== undefined ? forced.dwellSeconds / 60 : 30 + hash * 30;
      const dwellSeconds = (forced?.dwellSeconds ?? dwellMinutes * 60) * this.dwell();
      civilian.dwellDeadline = now + dwellSeconds;
      civilian.returnAt = null;
      if (id) {
        this.roster.setRoutine(id, { protected: false, windows: [{ from: 0, until: civilian.dwellDeadline }] });
      }
      this.assignPostVoteActivity(civilian);
      return;
    }

    if (intention === 'long_stay') {
      civilian.dwellDeadline = Infinity;
      civilian.returnAt = null;
      if (id) {
        this.roster.setRoutine(id, { protected: true, windows: [{ from: 0, until: 86400 }] });
      }
      this.assignPostVoteActivity(civilian);
      return;
    }

    if (intention === 'leave_and_return') {
      // Check remaining time before close (e.g. 14:30 = 21600s, or relative to now)
      // If late voter (less than 40 mins = 2400s left until closing), dwell naturally instead of impossible return
      const remainingTime = 21600 - now;
      if (remainingTime < 2400 && forced?.returnAtSeconds === undefined) {
        civilian.dwellDeadline = now + 1800;
        civilian.returnAt = null;
        if (id) {
          this.roster.setRoutine(id, { protected: false, windows: [{ from: 0, until: civilian.dwellDeadline }] });
        }
        this.assignPostVoteActivity(civilian);
        return;
      }

      const hash = ((hashString(`${this.runSeed}::return::${civilian.id}`) >>> 0) % 1000) / 1000;
      const departDelay = forced?.dwellSeconds ?? 45;
      const departTime = now + departDelay;
      const returnInterval = forced?.returnAtSeconds !== undefined
        ? forced.returnAtSeconds - departTime
        : (30 + hash * 20) * 60;
      const returnAt = forced?.returnAtSeconds ?? (departTime + returnInterval);
      if (returnAt <= departTime + 10) {
        // Voted after their planned step-out was already over (a scenario's fixed return time): they are simply here
        // for the rest of their day instead of leaving and "returning" in the past.
        civilian.dwellDeadline = Infinity;
        civilian.returnAt = null;
        if (id) this.roster.setRoutine(id, { protected: false, windows: [{ from: 0, until: 86400 }] });
        this.assignPostVoteActivity(civilian);
        return;
      }

      civilian.dwellDeadline = departTime;
      civilian.returnAt = returnAt;
      if (id) {
        this.roster.setRoutine(id, {
          protected: false,
          windows: [
            { from: 0, until: departTime + 10 },
            { from: returnAt, until: 86400 },
          ],
        });
      }
      this.assignPostVoteActivity(civilian);
      return;
    }
  }

  private assignPostVoteActivity(civilian: Civilian): void {
    const choice = civilian.postVoteChoice;
    if (choice === 'observe') {
      const obsPose = this.queue.pickObservationPose(civilian.id);
      const obsRoute = getVoterObservationRoute(obsPose);
      civilian.walkTo(obsPose, 'staying_to_observe', obsRoute);
      return;
    }

    if (choice === 'socialize') {
      const openGroup = this.socialGroups.find(
        (g) =>
          g.members.length < 4 &&
          !this.queue.civilians.some(
            (c) =>
              c.id !== civilian.id &&
              (c.state === 'staying_to_observe' || c.state === 'loitering') &&
              Math.hypot(c.destination.x - g.center.x, c.destination.z - g.center.z) < 1.9,
          ),
      );
      if (openGroup) {
        this.joinSocialGroup(openGroup, civilian);
      } else {
        const anchor = this.pickSocialAnchor(civilian.id);
        this.createSocialGroup([civilian], anchor, this.randomRange(25, 40));
      }
      return;
    }

    if (choice === 'stand_alone') {
      const spot = this.queue.pickStandingSpot(civilian.id, LOITER_SPOTS, this.idCounter);
      const loiterRoute = getVoterObservationRoute(spot);
      civilian.walkTo(spot, 'loitering', loiterRoute);
      civilian.stateTimer = this.randomRange(30, 50) * this.dwell();
      if (Math.random() < 0.3) civilian.carrying = 'phone';
      return;
    }

    const openGroup = this.socialGroups.find(
      (g) =>
        g.members.length < 4 &&
        !this.queue.civilians.some(
          (c) =>
            c.id !== civilian.id &&
            (c.state === 'staying_to_observe' || c.state === 'loitering') &&
            Math.hypot(c.destination.x - g.center.x, c.destination.z - g.center.z) < 1.9,
        ),
    );

    const hash = ((hashString(`${this.runSeed}::act::${civilian.id}::${civilian.depositTime}`) >>> 0) % 100) / 100;
    if (openGroup && hash < 0.40) {
      this.joinSocialGroup(openGroup, civilian);
    } else if (hash < 0.70) {
      const obsPose = this.queue.pickObservationPose(civilian.id);
      const obsRoute = getVoterObservationRoute(obsPose);
      civilian.walkTo(obsPose, 'staying_to_observe', obsRoute);
    } else {
      const spot = this.queue.pickStandingSpot(civilian.id, LOITER_SPOTS, this.idCounter);
      const loiterRoute = getVoterObservationRoute(spot);
      civilian.walkTo(spot, 'loitering', loiterRoute);
      civilian.stateTimer = this.randomRange(30, 50) * this.dwell();
      if (Math.random() < 0.3) civilian.carrying = 'phone';
    }
  }

  private joinSocialGroup(group: SocialGroup, civilian: Civilian): void {
    group.members.push(civilian);
    const count = group.members.length;
    const radius = 0.85;
    for (let i = 0; i < count; i++) {
      const m = group.members[i]!;
      const angle = (i / count) * Math.PI * 2;
      const targetX = group.center.x + Math.cos(angle) * radius;
      const targetZ = group.center.z + Math.sin(angle) * radius;
      const facingYaw = Math.atan2(group.center.x - targetX, group.center.z - targetZ);
      const groupRoute = getVoterObservationRoute({ x: targetX, z: targetZ });
      m.walkTo({ x: targetX, z: targetZ, yaw: facingYaw }, 'socializing', groupRoute);
      m.stateTimer = Math.max(10, group.maxDuration - group.timer);
    }
  }

  /** Dev/test fixture: force a civilian's post-vote intention and dwell/return deadlines. */
  forceIntention(
    civilianId: string,
    intention: PostVoteIntention,
    options?: { dwellSeconds?: number; returnAtSeconds?: number },
  ): void {
    this.forcedIntentions.set(civilianId, {
      intention,
      dwellSeconds: options?.dwellSeconds,
      returnAtSeconds: options?.returnAtSeconds,
    });
    const c = this._civilians.find((civ) => civ.id === civilianId);
    if (c) {
      c.postVoteIntention = intention;
      if (c.hasVoted) {
        this.handlePostVote(c);
      }
    }
    this.events.emit('changed', {});
  }

  /**
   * Someone cut the player off (Prompt 43): they step out of the polling area and come back later, like any
   * leave-and-return person (same body, identity and memory; no second vote; someone who had not voted yet comes back
   * to vote). It never overrides the voter lifecycle: a person in the line, at a station, holding a ballot, held in a
   * conversation or by a scenario, or reserved in the line, leaves only once those owners are done with them (for a
   * voter, right after depositing). A return later than the routine allows becomes "gone" through the normal absent
   * rules. Idempotent per body.
   */
  withdrawFromPlayer(civilianId: string, returnAfterSeconds = WITHDRAW_RETURN_SECONDS): void {
    const c = this._civilians.find((civ) => civ.id === civilianId);
    if (!c || c.state === 'departed' || c.state === 'leaving' || c.state === 'leaving_polling_area') return;
    this.withdrawals.set(civilianId, Math.max(60, returnAfterSeconds));
    this.updateWithdrawals();
  }

  /** Cheap: the map is almost always empty. Runs every frame so a released person walks off at once. */
  private updateWithdrawals(): void {
    if (this.withdrawals.size === 0) return;
    const now = this.nowSeconds();
    for (const [civilianId, returnAfter] of [...this.withdrawals]) {
      const c = this._civilians.find((civ) => civ.id === civilianId);
      if (!c || c.state === 'departed' || c.state === 'leaving' || c.state === 'leaving_polling_area') {
        this.withdrawals.delete(civilianId);
        continue;
      }
      if (c.hasBallot || c.isHeld || c.exception || this.queue.reservedSlotOf(c.id) >= 0) continue;
      if (!['loitering', 'socializing', 'staying_to_observe'].includes(c.state)) continue;
      this.withdrawals.delete(civilianId);
      for (const group of this.socialGroups) {
        const index = group.members.indexOf(c);
        if (index >= 0) group.members.splice(index, 1);
      }
      const returnAt = now + returnAfter;
      c.dwellDeadline = now;
      c.returnAt = returnAt;
      const id = this.roster.idForBody(c.id);
      if (id) this.roster.setRoutine(id, { protected: false, windows: [{ from: 0, until: now + 10 }, { from: returnAt, until: 86400 }] });
      c.leave(this.exitRoute);
      this.events.emit('changed', {});
    }
  }

  /** Dev/test fixture: signal the counting milestone to transition post-vote crowd to orderly observation. */
  triggerCountingSeam(): void {
    for (const group of [...this.socialGroups]) {
      this.dissolveGroup(group);
    }
    for (const c of this._civilians) {
      if (c.hasVoted && !c.exception && !c.isHeld) {
        if (c.state !== 'staying_to_observe') {
          const obsPose = this.queue.pickObservationPose(c.id);
          c.walkTo(obsPose, 'staying_to_observe', getVoterObservationRoute(obsPose));
        }
      }
    }
    this.events.emit('countingSeamTriggered', {});
    this.events.emit('changed', {});
  }

  /** Dev/test fixture: trigger a safe voluntary departure without civic penalty. */
  triggerSafeDeparture(civilianId?: string): Civilian | null {
    const c = civilianId
      ? this._civilians.find((civ) => civ.id === civilianId)
      : this._civilians.find(
          (civ) =>
            civ.hasVoted &&
            !civ.isHeld &&
            !civ.exception &&
            ['loitering', 'socializing', 'staying_to_observe'].includes(civ.state),
        );
    if (!c) return null;
    for (const group of this.socialGroups) {
      const index = group.members.indexOf(c);
      if (index >= 0) group.members.splice(index, 1);
    }
    c.leave(this.exitRoute);
    this.events.emit('changed', {});
    return c;
  }

  /** Dev/test fixture: override population budget/caps live. */
  setBudgetConfig(config: Partial<PollingPopulationDirectorConfig>): void {
    Object.assign(this.config, config);
    this.events.emit('changed', {});
  }

  private pickPostVoteChoice(): PostVoteChoice {
    const w = this.mood().postVoteWeights;
    const pLeave = this.config.leaveProbability * w.leave;
    const pObs = pLeave + this.config.observeProbability * w.observe;
    const pSoc = pObs + this.config.socializeProbability * w.socialize;
    const total = pSoc + this.config.standAloneProbability * w.stand_alone;
    // With neutral weights `total` is the configured total and this is the original draw.
    const r = Math.random() * (total > 0 ? total : 1);

    if (r < pLeave) return 'leave';
    if (r < pObs) return 'observe';
    if (r < pSoc) return 'socialize';
    return 'stand_alone';
  }

  private isNeutralWeights(w: PopulationMood['postVoteWeights']): boolean {
    return w.leave === 1 && w.observe === 1 && w.socialize === 1 && w.stand_alone === 1;
  }

  private dwell(): number {
    const d = this.mood().idleDwellScale;
    return Number.isFinite(d) && d > 0 ? d : 1;
  }

  /**
   * One chance, per voter who is not yet in the line, to decide to go home. Rolls no dice while the crowd is
   * calm. Returns true if they turned back (they are already on their way out).
   */
  private decidesToTurnBack(civ: Civilian): boolean {
    if (this.turnAwayDecided.has(civ.id)) return false;
    const chance = this.mood().turnAwayChance;
    if (!(chance > 0)) return false;
    this.turnAwayDecided.add(civ.id);
    if (Math.random() >= chance) return false;
    civ.leave(getTurnAwayRoute());
    this.events.emit('civilianDiscouraged', { id: civ.id });
    return true;
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
}
