import { CollisionWorld } from '../world/collision';
import { describe, expect, it } from 'vitest';
import { Civilian, type StationName, type VoterJourneyContext } from './Civilian';
import type { PollingStationPoses } from '../world/markers';

const home = { x: 0, z: 0, yaw: Math.PI };

const testStations: PollingStationPoses = {
  accreditation: { x: 3.5, z: -3.0, yaw: Math.PI },
  ballotCollection: { x: 4.5, z: -3.0, yaw: Math.PI },
  votingBooth: { x: 6.8, z: -2.8, yaw: Math.PI },
  ballotDeposit: { x: 5.2, z: -0.2, yaw: Math.PI },
  boothWaitingPoint: { x: 5.6, z: -3.0 },
  ballotBoxWaitingPoint: { x: 6.2, z: -1.4 },
};

const testExitRoute = [
  { x: 4.8, z: 2.5 },
  { x: 2.0, z: 8.0 },
  { x: 0.0, z: 26.0 },
];

const testObservationPose = { x: -6.5, z: 2.5, yaw: Math.PI * 0.25 };

function createTestContext(overrides?: Partial<VoterJourneyContext>): {
  context: VoterJourneyContext;
  claims: { station: StationName; id: string }[];
  releases: { station: StationName; id: string }[];
  occupants: Map<StationName, string>;
} {
  const claims: { station: StationName; id: string }[] = [];
  const releases: { station: StationName; id: string }[] = [];
  const occupants = new Map<StationName, string>();

  const context: VoterJourneyContext = {
    stations: testStations,
    exitRoute: testExitRoute,
    observationPose: testObservationPose,
    isStationAvailable: (st, id) => {
      const occ = occupants.get(st);
      return occ === undefined || occ === id;
    },
    claimStation: (st, id) => {
      occupants.set(st, id);
      claims.push({ station: st, id });
    },
    releaseStation: (st, id) => {
      if (occupants.get(st) === id) occupants.delete(st);
      releases.push({ station: st, id });
    },
    ...overrides,
  };

  return { context, claims, releases, occupants };
}

describe('Civilian', () => {
  it('stays put until told to move', () => {
    const c = new Civilian('c1', home);
    c.update(1, 2);
    expect(c.x).toBe(0);
    expect(c.isMoving).toBe(false);
  });

  it('walks to a slot at a fixed speed, then snaps exactly onto it and takes its facing', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 0, z: -1.2, yaw: Math.PI });
    expect(c.isMoving).toBe(true);
    expect(c.isSettling).toBe(true);
    c.update(0.5, 1.6);
    expect(c.z).toBeCloseTo(-0.8, 6);
    c.update(0.5, 1.6);
    expect(c.z).toBe(-1.2);
    expect(c.isMoving).toBe(false);
    expect(c.yaw).toBe(Math.PI);
  });

  it('never overshoots with a huge step', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 1, z: 1, yaw: 0 });
    c.update(100, 5);
    expect(c.x).toBe(1);
    expect(c.z).toBe(1);
  });

  it('retargeting mid-walk heads for the new slot', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 0, z: -2, yaw: Math.PI });
    c.update(0.5, 1);
    c.moveToSlot({ x: 0, z: -1, yaw: Math.PI });
    c.update(10, 1);
    expect(c.z).toBe(-1);
  });

  it('follows a route in order and then departs, even with one big step', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 0, z: -1 }, { x: 3, z: -1 }]);
    expect(c.state).toBe('leaving');
    expect(c.isSettling).toBe(false);
    c.update(0.5, 1);
    expect(c.z).toBeCloseTo(-0.5, 6);
    c.update(100, 1);
    expect(c.state).toBe('departed');
    expect(c.x).toBe(3);
    expect(c.z).toBe(-1);
    expect(c.isMoving).toBe(false);
  });

  it('a leaving civilian ignores slot orders', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 5, z: 0 }]);
    c.moveToSlot({ x: 0, z: -9, yaw: 0 });
    c.update(100, 1);
    expect(c.x).toBe(5);
    expect(c.z).toBe(0);
  });

  it('an empty route departs immediately', () => {
    const c = new Civilian('c1', home);
    c.leave([]);
    expect(c.state).toBe('departed');
  });

  it('reset restores position, facing and state, even mid-walk or departed', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 9, z: 9 }]);
    c.update(0.3, 1);
    c.reset();
    expect([c.x, c.z, c.yaw, c.state, c.isMoving]).toEqual([0, 0, Math.PI, 'queued', false]);
    c.leave([{ x: 1, z: 0 }]);
    c.update(10, 1);
    c.reset();
    expect(c.state).toBe('queued');
    expect(c.x).toBe(0);
  });

  it('ignores zero, negative and NaN time', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 1, z: 0, yaw: 0 });
    c.update(0, 1);
    c.update(-1, 1);
    c.update(Number.NaN, 1);
    expect(c.x).toBe(0);
  });
});

describe('Civilian: complete voter lifecycle', () => {
  it('progresses through the full 10-step voting journey and departs for leaving voters', () => {
    const { context, claims, releases } = createTestContext();
    const c = new Civilian('voter_01', { x: 3.5, z: -1.8, yaw: Math.PI }, {
      timings: {
        speedMultiplier: 1.0,
        accreditationDuration: 1.0,
        ballotCollectionDuration: 1.0,
        votingDuration: 2.0,
        castingDuration: 1.0,
      },
      postVoteChoice: 'leave',
    });

    expect(c.state).toBe('queued');
    expect(c.hasBallot).toBe(false);
    expect(c.hasVoted).toBe(false);
    expect(c.isAccredited).toBe(false);

    // 1. Queue release -> at_accreditation
    c.startVoterJourney(context);
    expect(c.state).toBe('at_accreditation');
    expect(c.isMoving).toBe(true);
    expect(claims).toContainEqual({ station: 'accreditation', id: 'voter_01' });

    // Walk to accreditation point (from z=-1.8 to z=-3.0 is 1.2m; at 1.6m/s takes ~0.75s)
    c.update(0.8, 1.6);
    expect(c.x).toBe(3.5);
    expect(c.z).toBe(-3.0);
    expect(c.state).toBe('being_accredited');
    expect(c.isMoving).toBe(false);

    // Complete accreditation pause (1.0s)
    c.update(1.0, 1.6);
    expect(c.isAccredited).toBe(true);
    expect(c.state).toBe('accredited');
    expect(releases).toContainEqual({ station: 'accreditation', id: 'voter_01' });
    expect(claims).toContainEqual({ station: 'ballot_collection', id: 'voter_01' });

    // Walk to ballot collection (from x=3.5 to x=4.5 is 1.0m; at 1.6m/s takes ~0.63s)
    c.update(0.7, 1.6);
    expect(c.x).toBe(4.5);
    expect(c.z).toBe(-3.0);
    expect(c.state).toBe('collecting_ballot');

    // Complete ballot collection pause (1.0s)
    c.update(1.0, 1.6);
    expect(c.hasBallot).toBe(true);
    expect(c.state).toBe('walking_to_voting_area');
    expect(releases).toContainEqual({ station: 'ballot_collection', id: 'voter_01' });
    expect(claims).toContainEqual({ station: 'voting_booth', id: 'voter_01' });

    // Walk to voting booth (from (4.5, -3.0) to (6.8, -2.8); distance ~2.31m; at 1.6m/s takes ~1.45s)
    c.update(1.5, 1.6);
    expect(c.x).toBe(6.8);
    expect(c.z).toBe(-2.8);
    expect(c.state).toBe('voting_privately');

    // Complete private voting pause (2.0s)
    c.update(2.0, 1.6);
    expect(c.state).toBe('walking_to_ballot_box');
    expect(releases).toContainEqual({ station: 'voting_booth', id: 'voter_01' });
    expect(claims).toContainEqual({ station: 'ballot_deposit', id: 'voter_01' });

    // Walk to ballot box (from (6.8, -2.8) to (5.2, -0.2); distance ~3.05m; at 1.6m/s takes ~1.9s)
    c.update(3.0, 1.6);
    expect(c.x).toBe(5.2);
    expect(c.z).toBe(-0.2);
    expect(c.state).toBe('casting_ballot');

    // Complete ballot casting pause (1.0s)
    c.update(1.0, 1.6);
    expect(c.hasBallot).toBe(false);
    expect(c.hasVoted).toBe(true);
    expect(c.state).toBe('leaving_polling_area');
    expect(releases).toContainEqual({ station: 'ballot_deposit', id: 'voter_01' });

    // Follow exit route to off-screen destination (0, 26)
    c.update(50, 1.6);
    expect(c.state).toBe('departed');
    expect(c.x).toBe(0.0);
    expect(c.z).toBe(26.0);
    expect(c.isMoving).toBe(false);
  });

  it('observing voters walk to observation pose and remain active in world', () => {
    const { context } = createTestContext();
    const c = new Civilian('voter_obs', { x: 3.5, z: -1.8, yaw: Math.PI }, {
      timings: {
        speedMultiplier: 1.0,
        accreditationDuration: 0.1,
        ballotCollectionDuration: 0.1,
        votingDuration: 0.1,
        castingDuration: 0.1,
      },
      postVoteChoice: 'observe',
    });

    c.startVoterJourney(context);
    // Step through accreditation, ballot collection, voting, casting
    for (let i = 0; i < 200; i++) c.update(0.05, 5.0);

    expect(c.hasVoted).toBe(true);
    expect(c.hasBallot).toBe(false);
    expect(c.isAccredited).toBe(true);
    // Step to observation pose (-6.5, 2.5)
    for (let i = 0; i < 200; i++) c.update(0.05, 2.0);

    expect(c.state).toBe('staying_to_observe');
    expect(c.x).toBe(-6.5);
    expect(c.z).toBe(2.5);
    expect(c.yaw).toBe(testObservationPose.yaw);
    expect(c.isMoving).toBe(false);

    // Stays at observation pose over time (never departs)
    for (let i = 0; i < 50; i++) c.update(0.1, 2.0);
    expect(c.state).toBe('staying_to_observe');
    expect(c.x).toBe(-6.5);
    expect(c.z).toBe(2.5);
  });

  it('holds at waiting point if voting booth is occupied, then advances when freed', () => {
    const { context, occupants } = createTestContext();
    // Simulate someone occupying the voting booth
    occupants.set('voting_booth', 'other_voter');

    const c = new Civilian('voter_wait', { x: 3.5, z: -1.8, yaw: Math.PI }, {
      timings: {
        speedMultiplier: 1.0,
        accreditationDuration: 0.1,
        ballotCollectionDuration: 0.1,
        votingDuration: 1.0,
        castingDuration: 0.1,
      },
      postVoteChoice: 'leave',
    });

    c.startVoterJourney(context);
    // Advance past accreditation and ballot collection
    for (let i = 0; i < 50; i++) c.update(0.05, 2.0);
    expect(c.hasBallot).toBe(true);
    expect(c.state).toBe('walking_to_voting_area');

    // Steps to holding point (5.6, -3.0) because booth is occupied
    for (let i = 0; i < 50; i++) c.update(0.05, 2.0);
    expect(c.x).toBeCloseTo(5.6, 2);
    expect(c.z).toBeCloseTo(-3.0, 2);
    expect(c.state).toBe('walking_to_voting_area');
    expect(c.isMoving).toBe(false);

    // Now booth is freed!
    occupants.delete('voting_booth');
    c.update(0.1, 2.0);
    expect(c.isMoving).toBe(true);

    // Walks into booth and enters private voting
    for (let i = 0; i < 15; i++) c.update(0.05, 2.0);
    expect(c.x).toBe(testStations.votingBooth.x);
    expect(c.z).toBe(testStations.votingBooth.z);
    expect(c.state).toBe('voting_privately');

    // Finishes voting and walks to ballot box
    for (let i = 0; i < 25; i++) c.update(0.05, 2.0);
    expect(c.state).toBe('walking_to_ballot_box');
  });

  it('reset restores everything cleanly mid-journey and releases held stations', () => {
    const { context, occupants } = createTestContext();
    const c = new Civilian('voter_reset', { x: 3.5, z: -1.8, yaw: Math.PI }, {
      timings: {
        speedMultiplier: 1.0,
        accreditationDuration: 5.0,
        ballotCollectionDuration: 5.0,
        votingDuration: 5.0,
        castingDuration: 5.0,
      },
    });

    c.startVoterJourney(context);
    c.update(1.0, 2.0);
    expect(occupants.get('accreditation')).toBe('voter_reset');

    c.reset();
    expect(c.state).toBe('queued');
    expect(c.hasBallot).toBe(false);
    expect(c.hasVoted).toBe(false);
    expect(c.isAccredited).toBe(false);
    expect(c.x).toBe(3.5);
    expect(c.z).toBe(-1.8);
    expect(occupants.has('accreditation')).toBe(false);
  });

  it('supports walkTo and ambient loitering / socializing countdown', () => {
    const c = new Civilian('ambient_1', { x: 0, z: 0, yaw: 0 }, {
      initialState: 'arriving',
    });
    expect(c.state).toBe('arriving');

    c.walkTo({ x: 5, z: 0, yaw: Math.PI / 2 }, 'loitering');
    expect(c.state).toBe('loitering');
    expect(c.isMoving).toBe(true);

    c.stateTimer = 10;
    c.update(2.5, 2.0); // moves 5m (arrives)
    expect(c.x).toBe(5);
    expect(c.isMoving).toBe(false);
    expect(c.yaw).toBe(Math.PI / 2);
    expect(c.stateTimer).toBe(7.5);
  });

  it('stops and waits when path is blocked by another person (player or NPC)', () => {
    const c = new Civilian('walker_1', { x: 0, z: 0, yaw: 0 }, { initialState: 'moving_forward' });
    c.moveToSlot({ x: 0, z: 5, yaw: 0 });

    // Place an obstacle at z = 1.0 directly in front
    const obstacles = [{ id: 'player', x: 0, z: 1.0, radius: 0.38 }];

    // Attempt to step forward by 2m (dt = 1.0, speed = 2.0)
    c.update(1.0, 2.0, obstacles);

    // Obstacle is at z=1.0 with radius 0.38, civilian radius is 0.35 -> min separation 0.73m.
    // If c stepped to z = 2.0, it would have moved past the obstacle.
    // Since the path is blocked, c stops before violating minSep.
    expect(c.z).toBe(0);
    const distToObstacle = Math.hypot(c.x - obstacles[0]!.x, c.z - obstacles[0]!.z);
    expect(distToObstacle).toBeGreaterThanOrEqual(0.70);
  });

  it('queue members keep waiting while blocked, then resume when space opens (no reordering)', () => {
    const c = new Civilian('q_1', { x: 0, z: 0, yaw: 0 }, { initialState: 'moving_forward' });
    c.moveToSlot({ x: 0, z: 3, yaw: 0 });
    const blocker = { id: 'player', x: 0, z: 1.0, radius: 0.38 };
    for (let i = 0; i < 100; i++) c.update(0.1, 1.6, [blocker]);
    expect(c.z).toBeLessThan(0.4);
    expect(c.x).toBe(0);
    expect(c.blockedBy).toBe('player');
    expect(c.blockedSeconds).toBeGreaterThan(5);
    for (let i = 0; i < 100; i++) c.update(0.1, 1.6, []);
    expect(c.z).toBe(3);
    expect(c.blockedBy).toBeNull();
    expect(c.blockedSeconds).toBe(0);
  });

  it('a free-walking civilian steps round someone standing in the way and never gets inside their space', () => {
    const c = new Civilian('walker_2', { x: 0, z: 0, yaw: 0 });
    c.walkTo({ x: 0, z: 6, yaw: 0 }, 'arriving');
    const other = { id: 'other', x: 0, z: 2, radius: 0.35 };
    let minDist = Infinity;
    for (let i = 0; i < 400 && c.isMoving; i++) {
      c.update(0.05, 1.6, [other]);
      minDist = Math.min(minDist, Math.hypot(c.x - other.x, c.z - other.z));
    }
    expect(c.isMoving).toBe(false);
    expect(c.z).toBe(6);
    expect(minDist).toBeGreaterThanOrEqual(0.69);
  });

  it('a large step cannot jump over a person', () => {
    const c = new Civilian('walker_3', { x: 0, z: 0, yaw: 0 }, { initialState: 'moving_forward' });
    c.moveToSlot({ x: 0, z: 5, yaw: 0 });
    c.update(10, 2.0, [{ id: 'p', x: 0, z: 2, radius: 0.38 }]);
    expect(c.z).toBeLessThan(2);
  });

  it('overlapping people can walk apart (moving away is never blocked)', () => {
    const c = new Civilian('walker_4', { x: 0, z: 0, yaw: 0 });
    c.walkTo({ x: 0, z: -3, yaw: 0 }, 'arriving');
    c.update(0.5, 1.6, [{ id: 'o', x: 0, z: 0.2, radius: 0.35 }]);
    expect(c.z).toBeLessThan(0);
  });

  it('never ends up inside a wall collider, even when walking straight at it', () => {
    const world = new CollisionWorld([{ id: 'w', minX: -5, maxX: 5, minZ: 2, maxZ: 3 }]);
    const c = new Civilian('walker_5', { x: 0, z: 0, yaw: 0 });
    c.walkTo({ x: 0, z: 6, yaw: 0 }, 'arriving');
    for (let i = 0; i < 400; i++) {
      c.update(0.05, 1.6, [], world);
      expect(world.isBlocked(c.x, c.z, c.radius - 0.01)).toBe(false);
    }
  });

  it('enterQueue turns a free-walking arrival into an ordered queue member that walks to its slot', () => {
    const c = new Civilian('arr_1', { x: 0, z: 9, yaw: 0 }, { initialState: 'arriving' });
    c.enterQueue({ x: 0, z: 5, yaw: Math.PI });
    expect(c.state).toBe('moving_forward');
    for (let i = 0; i < 200; i++) c.update(0.05, 1.6);
    expect(c.state).toBe('queued');
    expect(c.z).toBe(5);
  });
});

describe('Civilian: standing in each other\'s way', () => {
  /** A one-person-wide lane with one stationary person standing in it: no room to step round. */
  const lane = new CollisionWorld([
    { id: 'west', minX: -2, maxX: -0.45, minZ: -20, maxZ: 20 },
    { id: 'east', minX: 0.45, maxX: 2, minZ: -20, maxZ: 20 },
  ]);
  const blocker = { id: 'blocker', x: 0, z: 5, radius: 0.35 };

  function walkLane(civ: Civilian, seconds: number): void {
    for (let i = 0; i < seconds / 0.05; i++) civ.update(0.05, 1.6, [blocker], lane);
  }

  it('a free-walking voter held up for a long time eventually passes through, instead of waiting for ever', () => {
    const civ = new Civilian('walker', { x: 0, z: 9, yaw: 0 }, { initialState: 'loitering' });
    civ.walkTo({ x: 0, z: 1, yaw: 0 }, 'loitering');
    walkLane(civ, 4);
    expect(civ.z).toBeGreaterThan(5.5); // still held up behind them
    expect(civ.isPassingThrough).toBe(false);
    walkLane(civ, 8);
    expect(civ.z).toBeLessThan(4.9); // got through
  });

  it('a place in the line is never given up: line members keep waiting however long it takes', () => {
    const civ = new Civilian('line', { x: 0, z: 9, yaw: 0 }, { initialState: 'queued' });
    civ.moveToSlot({ x: 0, z: 1, yaw: 0 });
    walkLane(civ, 30);
    expect(civ.isPassingThrough).toBe(false);
    expect(civ.z).toBeGreaterThan(5.5);
  });

  it('forgets being held up on reset', () => {
    const civ = new Civilian('walker', { x: 0, z: 9, yaw: 0 }, { initialState: 'loitering' });
    civ.walkTo({ x: 0, z: 1, yaw: 0 }, 'loitering');
    walkLane(civ, 7);
    civ.reset();
    expect(civ.isPassingThrough).toBe(false);
    expect(civ.blockedSeconds).toBe(0);
  });
});
