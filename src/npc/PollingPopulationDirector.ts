import { TypedEmitter } from '../core/TypedEmitter';
import type { QueueSystem } from '../election/queue/QueueSystem';
import {
  type Point2,
  type Pose,
  type PostVoteChoice,
  Civilian,
} from './Civilian';
import {
  type PollingStationPoses,
  getObservationPoses,
  getPollingStationPoses,
  getVoterExitRoute,
} from '../world/markers';

export interface PollingPopulationDirectorConfig {
  readonly initialVoters: number;
  readonly minActiveVoters: number;
  readonly maxActiveVoters: number;
  readonly arrivalIntervalSeconds: readonly [number, number];
  readonly arrivalBurstProbability: number;
  readonly maxQueueSize: number;
  readonly maxTotalCivilians: number;
  readonly leaveProbability: number;
  readonly observeProbability: number;
  readonly socializeProbability: number;
  readonly standAloneProbability: number;
  readonly preVotePauseProbability?: number;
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
}

export interface PollingPopulationDirectorOptions {
  readonly queue: QueueSystem;
  readonly config: PollingPopulationDirectorConfig;
  readonly stations?: PollingStationPoses;
  readonly exitRoute?: readonly Point2[];
  readonly observationPoses?: readonly Pose[];
}

export interface PopulationDirectorEvents {
  civilianArrived: { readonly id: string };
  civilianQueued: { readonly id: string };
  civilianDeparted: { readonly id: string };
  groupFormed: { readonly id: string; readonly memberCount: number };
  groupDissolved: { readonly id: string };
  changed: Record<string, never>;
}

const DEFAULT_ARRIVAL_POINTS: readonly Pose[] = [
  { x: 0.0, z: 22.0, yaw: Math.PI }, // Roadside gate
  { x: 8.0, z: 22.0, yaw: Math.PI }, // Roadside east
  { x: -8.0, z: 22.0, yaw: Math.PI }, // Roadside west
];

const SOCIAL_ANCHORS: readonly Point2[] = [
  { x: -6.5, z: 2.2 }, // Under shade tree
  { x: -3.5, z: 7.0 }, // Courtyard bystander area
  { x: 9.0, z: 4.5 }, // East perimeter
  { x: -5.0, z: -10.5 }, // School veranda
];

const LOITER_SPOTS: readonly Pose[] = [
  { x: -6.8, z: 0.8, yaw: Math.PI * 0.3 }, // Tree bench
  { x: -3.5, z: 6.0, yaw: Math.PI * 0.1 }, // Courtyard edge
  { x: 8.5, z: 6.5, yaw: -Math.PI * 0.3 }, // East boundary wall
  { x: -5.0, z: -11.0, yaw: -Math.PI * 0.1 }, // School veranda
];

const QUEUE_APPROACH_POINT: Point2 = { x: 3.5, z: 5.5 };

/**
 * Manages autonomous, player-independent population flow at the polling unit.
 * Coordinates civilian arrivals, queue replenishment, post-vote dispersion,
 * conversational social grouping, and performance caps.
 */
export class PollingPopulationDirector {
  readonly events = new TypedEmitter<PopulationDirectorEvents>();
  private readonly config: PollingPopulationDirectorConfig;
  private readonly queue: QueueSystem;
  private readonly stations: PollingStationPoses;
  private readonly exitRoute: readonly Point2[];
  private readonly observationPoses: readonly Pose[];

  private readonly _civilians: Civilian[] = [];
  private readonly socialGroups: SocialGroup[] = [];

  private arrivalTimer = 0;
  private nextArrivalInterval = 5;
  private idCounter = 10;
  private paused = false;

  constructor(options: PollingPopulationDirectorOptions) {
    this.queue = options.queue;
    this.config = options.config;
    this.stations = options.stations ?? getPollingStationPoses();
    this.exitRoute = options.exitRoute ?? getVoterExitRoute();
    this.observationPoses = options.observationPoses ?? getObservationPoses();

    this.nextArrivalInterval = this.randomRange(
      this.config.arrivalIntervalSeconds[0],
      this.config.arrivalIntervalSeconds[1],
    );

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
    };
  }

  /**
   * Builds an immediately active, believable initial distribution across the polling unit:
   * several queued, one at accreditation, one in booth/ballot collection,
   * observers under shade, and a small social group.
   */
  seedInitialPopulation(): void {
    this.socialGroups.length = 0;
    this._civilians.length = 0;

    // 1. Queue occupants (civ_01, civ_02, civ_03)
    const queueSlotsCount = Math.min(3, this.config.maxQueueSize - 1);
    for (let i = 0; i < queueSlotsCount; i++) {
      const slotPose = this.queue.slotPose(i);
      const civ = new Civilian(`civ_${String(i + 1).padStart(2, '0')}`, slotPose, {
        initialState: 'queued',
        postVoteChoice: this.pickPostVoteChoice(),
      });
      this._civilians.push(civ);
      this.queue.registerCivilian(civ);
    }

    // 2. Civilian currently at accreditation station
    const accCivilian = new Civilian('civ_04', this.stations.accreditation, {
      initialState: 'being_accredited',
      postVoteChoice: this.pickPostVoteChoice(),
    });
    accCivilian.stateTimer = 1.5;
    accCivilian.startVoterJourney(this.createJourneyContext(accCivilian));
    this.queue.claimStation('accreditation', accCivilian.id);
    this._civilians.push(accCivilian);
    this.queue.registerCivilian(accCivilian);

    // 3. Civilian collecting ballot or at booth
    const boothCivilian = new Civilian('civ_05', this.stations.votingBooth, {
      initialState: 'voting_privately',
      postVoteChoice: this.pickPostVoteChoice(),
    });
    boothCivilian.hasBallot = true;
    boothCivilian.isAccredited = true;
    boothCivilian.stateTimer = 2.0;
    boothCivilian.startVoterJourney(this.createJourneyContext(boothCivilian));
    this.queue.claimStation('voting_booth', boothCivilian.id);
    this._civilians.push(boothCivilian);
    this.queue.registerCivilian(boothCivilian);

    // 4. Post-vote observer under tree shade
    const obsPose = this.observationPoses[0] ?? { x: -6.5, z: 2.5, yaw: Math.PI * 0.25 };
    const observer = new Civilian('civ_06', obsPose, {
      initialState: 'staying_to_observe',
      postVoteChoice: 'observe',
    });
    observer.hasVoted = true;
    observer.isAccredited = true;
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
  }

  /**
   * Main simulation update. Advances civilian behaviors, handles new arrivals,
   * replenishes queue, maintains social groups, and recycles departed civilians.
   */
  update(dt: number): void {
    if (this.paused || !(dt > 0) || !Number.isFinite(dt)) return;

    this.updateArrivals(dt);
    this.updateCiviliansFlow(dt);
    this.updateSocialGroups(dt);
    this.cleanupDeparted();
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
      this.queue.unregisterCivilian(c.id);
      const idx = this._civilians.indexOf(c);
      if (idx >= 0) this._civilians.splice(idx, 1);
    }
    this.events.emit('changed', {});
  }

  /** Full reset back to initial distribution and clear dynamic state. */
  reset(): void {
    this.arrivalTimer = 0;
    this.nextArrivalInterval = this.randomRange(
      this.config.arrivalIntervalSeconds[0],
      this.config.arrivalIntervalSeconds[1],
    );
    this.paused = false;
    this.seedInitialPopulation();
    this.events.emit('changed', {});
  }

  dispose(): void {
    this.socialGroups.length = 0;
    this._civilians.length = 0;
    this.events.clear();
  }

  // ---- internal simulation rules -----------------------------------------

  private get activeCount(): number {
    return this._civilians.filter((c) => c.state !== 'departed').length;
  }

  private updateArrivals(dt: number): void {
    if (this.activeCount >= this.config.maxTotalCivilians) return;

    this.arrivalTimer += dt;
    if (this.arrivalTimer >= this.nextArrivalInterval) {
      this.arrivalTimer = 0;
      this.nextArrivalInterval = this.randomRange(
        this.config.arrivalIntervalSeconds[0],
        this.config.arrivalIntervalSeconds[1],
      );

      this.spawnArrivingCivilian();

      // Burst arrival chance (e.g. 2 friends arriving together)
      if (
        Math.random() < this.config.arrivalBurstProbability &&
        this.activeCount < this.config.maxTotalCivilians
      ) {
        this.spawnArrivingCivilian();
      }
    }
  }

  private spawnArrivingCivilian(directToQueue = false): Civilian {
    const id = `civ_${++this.idCounter}`;
    const spawnPoint = DEFAULT_ARRIVAL_POINTS[this.idCounter % DEFAULT_ARRIVAL_POINTS.length]!;

    const civ = new Civilian(id, spawnPoint, {
      initialState: 'arriving',
      postVoteChoice: this.pickPostVoteChoice(),
    });

    const preVotePauseProb = this.config.preVotePauseProbability ?? 0.15;
    const shouldPause = !directToQueue && Math.random() < preVotePauseProb;

    if (shouldPause) {
      // Walks to an outer loiter spot before voting
      const loiter = LOITER_SPOTS[this.idCounter % LOITER_SPOTS.length]!;
      civ.walkTo(loiter, 'loitering');
      civ.stateTimer = this.randomRange(12, 22);
    } else {
      // Walks towards queue entrance
      civ.walkTo({ ...QUEUE_APPROACH_POINT, yaw: Math.PI }, 'arriving');
    }

    this._civilians.push(civ);
    this.queue.registerCivilian(civ);
    this.events.emit('civilianArrived', { id: civ.id });
    this.events.emit('changed', {});
    return civ;
  }

  private updateCiviliansFlow(_dt: number): void {
    for (const civ of this._civilians) {
      if (civ.state === 'arriving') {
        // Check if arrived near queue entrance
        const distToQueue = Math.hypot(civ.x - QUEUE_APPROACH_POINT.x, civ.z - QUEUE_APPROACH_POINT.z);
        if (distToQueue <= 1.4 && !civ.isMoving) {
          if (this.queue.canJoinCivilian()) {
            this.queue.joinCivilian(civ);
            this.events.emit('civilianQueued', { id: civ.id });
          } else {
            // Queue full: loiter briefly near entrance
            civ.walkTo(
              { x: QUEUE_APPROACH_POINT.x + 1.2, z: QUEUE_APPROACH_POINT.z + 1.0, yaw: Math.PI },
              'loitering',
            );
            civ.stateTimer = 6;
          }
        }
      } else if (civ.state === 'loitering') {
        // If loitering pre-vote civilian's pause timer expired, head to queue
        if (!civ.hasVoted && civ.stateTimer <= 0 && !civ.isMoving) {
          civ.walkTo({ ...QUEUE_APPROACH_POINT, yaw: Math.PI }, 'arriving');
        } else if (civ.hasVoted && civ.stateTimer <= 0 && !civ.isMoving) {
          // Post-vote loiterer ready to depart
          civ.walkTo(
            { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
            'leaving_polling_area',
            this.exitRoute,
          );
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
      maxDuration: duration ?? this.randomRange(25, 45),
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
    for (const member of group.members) {
      if (!member.hasVoted) {
        // Intending voter heads to the queue
        member.walkTo({ ...QUEUE_APPROACH_POINT, yaw: Math.PI }, 'arriving');
      } else {
        // Post-vote member departs or observes
        if (Math.random() < 0.65) {
          member.walkTo(
            { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
            'leaving_polling_area',
            this.exitRoute,
          );
        } else {
          const obsPose = this.observationPoses[this.idCounter % this.observationPoses.length]!;
          member.walkTo(obsPose, 'staying_to_observe');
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

    return {
      stations: this.stations,
      exitRoute: this.exitRoute,
      observationPose,
      isStationAvailable: (st: any, cid: string) => this.queue.isStationAvailable(st, cid),
      claimStation: (st: any, cid: string) => this.queue.claimStation(st, cid),
      releaseStation: (st: any, cid: string) => this.queue.releaseStation(st, cid),
      onPostVote: (c: Civilian) => this.handlePostVote(c),
    };
  }

  private handlePostVote(civilian: Civilian): void {
    const choice = civilian.postVoteChoice;

    if (choice === 'leave') {
      civilian.walkTo(
        { x: this.exitRoute[0]!.x, z: this.exitRoute[0]!.z, yaw: Math.PI },
        'leaving_polling_area',
        this.exitRoute,
      );
    } else if (choice === 'observe') {
      const obsPose = this.observationPoses[this._civilians.indexOf(civilian) % this.observationPoses.length]!;
      civilian.walkTo(obsPose, 'staying_to_observe');
    } else if (choice === 'socialize') {
      // Find an open group (< 4 members) or start a new group
      const openGroup = this.socialGroups.find((g) => g.members.length < 4);
      if (openGroup) {
        openGroup.members.push(civilian);
        const count = openGroup.members.length;
        const radius = 0.85;
        for (let i = 0; i < count; i++) {
          const m = openGroup.members[i]!;
          const angle = (i / count) * Math.PI * 2;
          const targetX = openGroup.center.x + Math.cos(angle) * radius;
          const targetZ = openGroup.center.z + Math.sin(angle) * radius;
          const facingYaw = Math.atan2(openGroup.center.x - targetX, openGroup.center.z - targetZ);
          m.walkTo({ x: targetX, z: targetZ, yaw: facingYaw }, 'socializing');
          m.stateTimer = openGroup.maxDuration - openGroup.timer;
        }
      } else {
        const anchor = SOCIAL_ANCHORS[this.idCounter % SOCIAL_ANCHORS.length]!;
        this.createSocialGroup([civilian], anchor, this.randomRange(25, 40));
      }
    } else {
      // stand_alone / loiter
      const spot = LOITER_SPOTS[this.idCounter % LOITER_SPOTS.length]!;
      civilian.walkTo(spot, 'loitering');
      civilian.stateTimer = this.randomRange(30, 50);
    }
  }

  private pickPostVoteChoice(): PostVoteChoice {
    const r = Math.random();
    const pLeave = this.config.leaveProbability;
    const pObs = pLeave + this.config.observeProbability;
    const pSoc = pObs + this.config.socializeProbability;

    if (r < pLeave) return 'leave';
    if (r < pObs) return 'observe';
    if (r < pSoc) return 'socialize';
    return 'stand_alone';
  }

  private randomRange(min: number, max: number): number {
    return min + Math.random() * (max - min);
  }
}
