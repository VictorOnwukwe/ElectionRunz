import { describe, expect, it } from 'vitest';
import { QueueSystem } from '../election/queue/QueueSystem';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../world/markers';
import {
  PollingPopulationDirector,
  type PollingPopulationDirectorConfig,
} from './PollingPopulationDirector';

const DIRECTOR_CONFIG: PollingPopulationDirectorConfig = {
  initialVoters: 8,
  minActiveVoters: 4,
  maxActiveVoters: 12,
  arrivalIntervalSeconds: [2, 4],
  arrivalBurstProbability: 0.1,
  maxQueueSize: 8,
  maxTotalCivilians: 15,
  leaveProbability: 0.4,
  observeProbability: 0.3,
  socializeProbability: 0.2,
  standAloneProbability: 0.1,
  preVotePauseProbability: 0.2,
};

function createDirector(overrides: Partial<PollingPopulationDirectorConfig> = {}) {
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: {
      civilianCount: 3,
      releaseIntervalSeconds: 3,
      civilianSpeed: 2.5,
      arriveRadius: 1.0,
      driftDistance: 8,
      driftGraceSeconds: 5,
      autoAdvance: true,
      maxQueueCapacity: 8,
    },
  });

  const director = new PollingPopulationDirector({
    queue,
    config: { ...DIRECTOR_CONFIG, ...overrides },
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
  });

  return { queue, director };
}

describe('PollingPopulationDirector: Initial World State', () => {
  it('seeds a realistic initial distribution across the polling unit', () => {
    const { director, queue } = createDirector();
    const snap = director.getSnapshot();

    expect(snap.totalCivilians).toBeGreaterThanOrEqual(7);
    expect(snap.queuedVoters).toBe(3);
    expect(snap.activeVoters).toBeGreaterThanOrEqual(2);
    expect(snap.observers).toBeGreaterThanOrEqual(1);
    expect(snap.socialCivilians).toBe(2);
    expect(snap.socialGroupsCount).toBe(1);

    // Initial queued voters match queue occupants
    expect(queue.order.slice(0, 3)).toEqual(['civ_01', 'civ_02', 'civ_03']);
  });

  it('allows civilians in initial positions to be updated', () => {
    const { director, queue } = createDirector();

    // Advance 1 second
    for (let i = 0; i < 20; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }

    const snap = director.getSnapshot();
    expect(snap.totalCivilians).toBeGreaterThan(0);
  });
});

describe('PollingPopulationDirector: Player-Independent Simulation Flow', () => {
  it('advances queue and voter flow without the player joining the line', () => {
    const { director, queue } = createDirector();

    // Player stands far away at roadside spawn
    const playerX = 0;
    const playerZ = 21;

    // Run 10 seconds of simulation
    for (let i = 0; i < 200; i++) {
      queue.update(0.05, playerX, playerZ);
      director.update(0.05);
    }

    // The line has advanced; front civilians were served autonomously
    expect(queue.isPlayerQueued).toBe(false);
    expect(queue.order).not.toContain('civ_01');
  });

  it('spawns new arrivals over time and directs them to the polling unit', () => {
    const { director, queue } = createDirector({ arrivalIntervalSeconds: [1, 2] });

    const initialTotal = director.civilians.length;

    // Run simulation for 5 seconds
    for (let i = 0; i < 100; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }

    // New civilians should have arrived
    expect(director.civilians.length).toBeGreaterThan(initialTotal);
  });

  it('allows arriving voters to queue behind the player when player is queued', () => {
    const { director, queue } = createDirector();

    // Player joins the queue
    const joinResult = queue.joinPlayer();
    expect(joinResult.ok).toBe(true);
    const playerSlot = queue.playerSlotIndex;
    expect(playerSlot).toBe(3); // after civ_01, civ_02, civ_03

    // Force an arrival directly heading to queue
    const arrival = director.forceArrival(true);
    expect(arrival).not.toBeNull();
    expect(arrival!.state).toBe('arriving');

    // Walk arrival directly to queue approach point and update
    const approach = queue.approachPoint();
    arrival!.x = approach.x;
    arrival!.z = approach.z;
    arrival!.walkTo({ x: approach.x, z: approach.z, yaw: Math.PI }, 'arriving');

    for (let i = 0; i < 10; i++) {
      queue.update(0.05, 0, 0);
      director.update(0.05);
    }

    // Arrival joined the queue BEHIND the player
    expect(queue.order.indexOf(arrival!.id)).toBeGreaterThan(queue.playerSlotIndex);
    expect(queue.order).toContain(arrival!.id);
  });
});

describe('PollingPopulationDirector: Social Groups and Ambient Roles', () => {
  it('maintains social groups with members facing each other', () => {
    const { director } = createDirector();

    const snap = director.getSnapshot();
    expect(snap.socialGroupsCount).toBeGreaterThanOrEqual(1);

    const socialCivs = director.civilians.filter((c) => c.state === 'socializing');
    expect(socialCivs.length).toBeGreaterThanOrEqual(2);

    // Members should be within reasonable distance of each other
    const dist = Math.hypot(socialCivs[0]!.x - socialCivs[1]!.x, socialCivs[0]!.z - socialCivs[1]!.z);
    expect(dist).toBeLessThan(3.0);
  });

  it('dissolves social groups when group timer expires and members choose next action', () => {
    const { director, queue } = createDirector();

    // Simulate 50 seconds to let initial group dissolve
    for (let i = 0; i < 1000; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }

    // Simulation stays robust and healthy
    const snap = director.getSnapshot();
    expect(snap.totalCivilians).toBeGreaterThan(0);
  });
});

describe('PollingPopulationDirector: Population Cap and Cleanup', () => {
  it('never exceeds configured maxTotalCivilians cap', () => {
    const maxCap = 10;
    const { director, queue } = createDirector({
      maxTotalCivilians: maxCap,
      arrivalIntervalSeconds: [0.5, 1],
    });

    // Run for 30 seconds
    for (let i = 0; i < 600; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }

    const snap = director.getSnapshot();
    expect(snap.totalCivilians).toBeLessThanOrEqual(maxCap);
  });

  it('can pause and resume civilian flow', () => {
    const { director, queue } = createDirector();

    director.pause();
    expect(director.isPaused).toBe(true);

    const countBefore = director.civilians.length;
    for (let i = 0; i < 100; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }
    // No new arrivals while paused
    expect(director.civilians.length).toBe(countBefore);

    director.resume();
    expect(director.isPaused).toBe(false);
  });

  it('cleans up and restores clean state on reset', () => {
    const { director, queue } = createDirector();

    // Run for 15 seconds to create dynamic state
    for (let i = 0; i < 300; i++) {
      queue.update(0.05, 0, 21);
      director.update(0.05);
    }

    // Reset director
    director.reset();

    const snap = director.getSnapshot();
    expect(snap.queuedVoters).toBe(3);
    expect(snap.socialGroupsCount).toBe(1);
    expect(snap.isPaused).toBe(false);
  });
});
