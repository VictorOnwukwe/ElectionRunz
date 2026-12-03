import { describe, expect, it } from 'vitest';
import { QueueSystem } from '../election/queue/QueueSystem';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../world/markers';
import { Civilian } from './Civilian';
import {
  PollingPopulationDirector,
  type PollingPopulationDirectorConfig,
  type PopulationMood,
} from './PollingPopulationDirector';
import { CROWD_MOOD_EFFECTS } from '../election/mood/crowdMoodEffects';

const CFG: PollingPopulationDirectorConfig = {
  initialVoters: 6,
  minActiveVoters: 2,
  maxActiveVoters: 10,
  arrivalIntervalSeconds: [2, 4],
  arrivalBurstProbability: 0,
  maxQueueSize: 6,
  maxTotalCivilians: 12,
  leaveProbability: 0.1,
  observeProbability: 0.4,
  socializeProbability: 0.3,
  standAloneProbability: 0.2,
  preVotePauseProbability: 0,
  maxPostVoteCivilians: 6,
  reservedQueueThroughput: 4,
};

const NEUTRAL: PopulationMood = CROWD_MOOD_EFFECTS.calm;

function makeDirector(
  mood: () => PopulationMood = () => NEUTRAL,
  configOverrides?: Partial<PollingPopulationDirectorConfig>,
  nowSeconds: () => number = () => 0,
) {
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
      maxQueueCapacity: 6,
    },
  });
  const director = new PollingPopulationDirector({
    queue,
    config: { ...CFG, ...configOverrides },
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    mood,
    nowSeconds,
  });
  return { queue, director };
}

describe('Post-Vote Population Retention (Prompt 41)', () => {
  it('assigns 10/25/40/25 intentions deterministically according to run seed', () => {
    const { director: dir1 } = makeDirector();
    const { director: dir2 } = makeDirector();

    const counts = { immediate: 0, temporary_stay: 0, long_stay: 0, leave_and_return: 0 };
    const n = 500;

    for (let i = 1; i <= n; i++) {
      const id = `test_voter_${i}`;
      const int1 = dir1.getAssignedIntention(id);
      const int2 = dir2.getAssignedIntention(id);
      expect(int1).toBe(int2); // Deterministic matching
      counts[int1]++;
    }

    // Check statistical distribution around 10%, 25%, 40%, 25%
    expect(counts.immediate / n).toBeGreaterThanOrEqual(0.05);
    expect(counts.immediate / n).toBeLessThanOrEqual(0.16);

    expect(counts.temporary_stay / n).toBeGreaterThanOrEqual(0.18);
    expect(counts.temporary_stay / n).toBeLessThanOrEqual(0.32);

    expect(counts.long_stay / n).toBeGreaterThanOrEqual(0.33);
    expect(counts.long_stay / n).toBeLessThanOrEqual(0.47);

    expect(counts.leave_and_return / n).toBeGreaterThanOrEqual(0.18);
    expect(counts.leave_and_return / n).toBeLessThanOrEqual(0.32);
  });

  it('immediate departure voters depart promptly after ballot deposit', () => {
    let currentTime = 100;
    const { director } = makeDirector(undefined, undefined, () => currentTime);
    const civ = director.civilians[0]!;

    director.forceIntention(civ.id, 'immediate', { dwellSeconds: 5 });
    civ.hasVoted = true;
    (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);

    expect(civ.postVoteIntention).toBe('immediate');
    expect(civ.dwellDeadline).toBe(105);
    expect(civ.state).toBe('leaving_polling_area');
    expect(civ.presenceState).toBe('departing');
  });

  it('temporary stay voters dwell 30-60 fictional minutes and cycle autonomous activities', () => {
    let currentTime = 200;
    const { director, queue } = makeDirector(undefined, undefined, () => currentTime);
    const civ = director.civilians[0]!;
    queue.unregisterCivilian(civ.id);

    director.forceIntention(civ.id, 'temporary_stay');
    civ.hasVoted = true;
    (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);

    expect(civ.postVoteIntention).toBe('temporary_stay');
    // 30–60 minutes in seconds = 1800–3600 seconds
    expect(civ.dwellDeadline).toBeGreaterThanOrEqual(200 + 1800);
    expect(civ.dwellDeadline).toBeLessThanOrEqual(200 + 3600);
    expect(['socializing', 'staying_to_observe', 'loitering']).toContain(civ.state);
    expect(civ.presenceState).toBe('present_post_vote');

    // Simulate time passing within dwell window: civilian remains present
    currentTime += 1000;
    director.update(1.0);
    expect(civ.state).not.toBe('departed');
    expect(civ.state).not.toBe('leaving');

    // Simulate time passing past dwell deadline: civilian stops moving and initiates departure
    currentTime = civ.dwellDeadline + 10;
    civ.stopMoving();
    director.update(1.0);
    expect(['leaving', 'departed', 'leaving_polling_area']).toContain(civ.state);
  });

  it('long-stay voters remain indefinitely until counting seam transitions them to orderly observation', () => {
    let currentTime = 500;
    const { director } = makeDirector(undefined, undefined, () => currentTime);
    const civ = director.civilians[0]!;

    director.forceIntention(civ.id, 'long_stay');
    civ.hasVoted = true;
    (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);

    expect(civ.postVoteIntention).toBe('long_stay');
    expect(civ.dwellDeadline).toBe(Infinity);

    // Simulate substantial advance
    currentTime += 7200; // +2 hours
    director.update(1.0);
    expect(civ.state).not.toBe('departed');
    expect(civ.state).not.toBe('leaving');

    // Trigger counting seam
    let seamEmitted = false;
    director.events.on('countingSeamTriggered', () => {
      seamEmitted = true;
    });
    director.triggerCountingSeam();

    expect(seamEmitted).toBe(true);
    expect(civ.state).toBe('staying_to_observe');
    expect(civ.presenceState).toBe('observing');
  });

  it('leave and return voters depart, store return time, return with stable identity, and cannot vote again', () => {
    let currentTime = 1000;
    const { director } = makeDirector(undefined, undefined, () => currentTime);
    const civ = director.civilians[0]!;
    const originalId = civ.id;

    director.forceIntention(civ.id, 'leave_and_return', {
      dwellSeconds: 10,
      returnAtSeconds: 1200,
    });
    civ.hasVoted = true;
    (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);

    expect(civ.postVoteIntention).toBe('leave_and_return');
    expect(civ.returnAt).toBe(1200);

    // Advance to departure deadline
    currentTime = 1015;
    director.update(1.0);
    civ.state = 'departed'; // simulate reached exit boundary
    (director as unknown as { cleanupDeparted(): void }).cleanupDeparted();

    // Verify civilian is recorded as temporarily away
    const summaryAway = director.getPopulationSummary();
    expect(summaryAway.away.temporarilyAway).toBeGreaterThanOrEqual(1);

    // Advance clock to scheduled return time
    currentTime = 1205;
    let returnEmitted = false;
    director.events.on('civilianReturned', (e) => {
      if (e.id === originalId) returnEmitted = true;
    });

    director.update(1.0);

    expect(returnEmitted).toBe(true);
    const returnedCiv = director.civilians.find((c) => c.id === originalId);
    expect(returnedCiv).toBeDefined();
    expect(returnedCiv!.hasReturned).toBe(true);
    expect(returnedCiv!.hasVoted).toBe(true); // Cannot vote a second time!
    expect(['arriving', 'socializing', 'staying_to_observe', 'loitering']).toContain(returnedCiv!.state);
  });

  it('someone released from the line gets the post-vote rules: a stays-all-day cast member is still there hours later', () => {
    let now = 3600;
    const { director, queue } = makeDirector(undefined, undefined, () => now);
    const civ = director.civilians.find((c) => !c.hasVoted && (c.state === 'queued' || c.state === 'moving_forward'))!;
    expect(civ).toBeDefined();
    director.forceIntention(civ.id, 'long_stay'); // what a scenario's stays_all_day schedule does

    // Line -> accreditation -> booth -> ballot box, with the real queue and journey.
    for (let i = 0; i < 20 * 600 && !civ.hasVoted; i++) {
      now += 0.05;
      queue.update(0.05, 0, 30);
      director.update(0.05);
    }
    expect(civ.hasVoted).toBe(true);
    expect(civ.postVoteIntention).toBe('long_stay');
    expect(civ.dwellDeadline).toBe(Infinity);

    // Hours later (well past an ordinary voter's routine), they have not been sent home.
    for (let i = 0; i < 400; i++) {
      now += 30;
      queue.update(0.05, 0, 30);
      director.update(0.05);
    }
    expect(director.civilians.some((c) => c.id === civ.id)).toBe(true);
    expect(civ.state).not.toBe('leaving');
    const npcId = director.roster.idForBody(civ.id)!;
    expect(director.roster.availability(npcId)).not.toBe('gone');
  });

  it('a fixed return time that has already passed when they vote does not crash: they simply stay', () => {
    const now = 9000; // after a scenario's 7200 s planned return
    const { director, queue } = makeDirector(undefined, undefined, () => now);
    const civ = director.civilians[0]!;
    queue.unregisterCivilian(civ.id);
    director.forceIntention(civ.id, 'leave_and_return', { dwellSeconds: 600, returnAtSeconds: 7200 });
    civ.hasVoted = true;
    expect(() => (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ)).not.toThrow();
    expect(civ.returnAt).toBeNull();
    expect(civ.dwellDeadline).toBe(Infinity);
    expect(director.roster.availability(director.roster.idForBody(civ.id)!)).not.toBe('gone');
  });

  it('someone who returns stays: the spent step-out deadline does not send them straight back out', () => {
    let now = 1000;
    const { director, queue } = makeDirector(undefined, undefined, () => now);
    const civ = director.civilians[0]!;
    queue.unregisterCivilian(civ.id);
    director.forceIntention(civ.id, 'leave_and_return', { dwellSeconds: 10, returnAtSeconds: 1200 });
    civ.hasVoted = true;
    (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);
    now = 1015;
    director.update(1);
    civ.state = 'departed';
    director.update(1);
    now = 1205;
    director.update(1);
    const back = director.civilians.find((c) => c.id === civ.id)!;
    expect(back.hasReturned).toBe(true);
    expect(back.returnAt).toBeNull();
    // Settled at their spot, then an hour of routine checks later they are still here.
    back.x = back.destination.x;
    back.z = back.destination.z;
    back.state = 'staying_to_observe';
    (back as unknown as { moving: boolean }).moving = false;
    for (let i = 0; i < 360; i++) {
      now += 10;
      director.update(0.05);
    }
    expect(director.civilians.some((c) => c.id === civ.id)).toBe(true);
    expect(back.state).not.toBe('leaving');
  });

  it('maintains separate budget accounting and preserves throughput without evicting observers', () => {
    const { director } = makeDirector(undefined, {
      maxTotalCivilians: 8,
      maxPostVoteCivilians: 4,
      reservedQueueThroughput: 3,
    });

    // Transition unvoted civilians until cap of 4 post-vote observers is reached
    const initialPostVote = director.activePostVoteCount;
    const unvoted = director.civilians.filter((c) => !c.hasVoted);
    const toTransition = unvoted.slice(0, 4 - initialPostVote);
    for (const civ of toTransition) {
      civ.hasVoted = true;
      director.forceIntention(civ.id, 'long_stay');
      (director as unknown as { handlePostVote(c: Civilian): void }).handlePostVote(civ);
    }

    const summary = director.getPopulationSummary();
    expect(summary.active.postVote).toBe(4);
    expect(summary.caps.maxPostVoteCivilians).toBe(4);
    expect(director.activePostVoteCount).toBe(4);

    // Even with 4 observers, observers are NEVER forcibly evicted when arrivals or updates happen
    director.update(1.0);
    expect(director.activePostVoteCount).toBe(4);
  });

  it('supports safe voluntary departure on panic/tension without civic penalty', () => {
    const { director } = makeDirector();
    const civ = director.civilians[0]!;
    civ.hasVoted = true;
    civ.state = 'staying_to_observe';

    const departed = director.triggerSafeDeparture(civ.id);
    expect(departed).toBe(civ);
    expect(civ.state).toBe('leaving');
  });

  it('resets cleanly: clears absent entries, intentions, and counters', () => {
    const { director } = makeDirector();
    director.forceIntention('civ_1', 'long_stay');
    director.reset();

    const summary = director.getPopulationSummary();
    expect(summary.away.temporarilyAway).toBe(0);
    expect(summary.away.deferredReturns).toBe(0);
  });
});
