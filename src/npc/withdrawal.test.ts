import { describe, expect, it } from 'vitest';
import { QueueSystem } from '../election/queue/QueueSystem';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../world/markers';
import { PollingPopulationDirector, WITHDRAW_RETURN_SECONDS, type PollingPopulationDirectorConfig } from './PollingPopulationDirector';
import { CROWD_MOOD_EFFECTS } from '../election/mood/crowdMoodEffects';

/** Prompt 43 follow-up: someone who cut the player off actually walks away, then returns later as the same person. */

const CFG: PollingPopulationDirectorConfig = {
  initialVoters: 6,
  minActiveVoters: 2,
  maxActiveVoters: 10,
  arrivalIntervalSeconds: [200, 400],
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

function makeDirector(now: () => number) {
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: { civilianCount: 3, releaseIntervalSeconds: 3, civilianSpeed: 2.5, arriveRadius: 1.0, driftDistance: 8, driftGraceSeconds: 5, autoAdvance: true, maxQueueCapacity: 6 },
  });
  const director = new PollingPopulationDirector({
    queue,
    config: CFG,
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    mood: () => CROWD_MOOD_EFFECTS.calm,
    nowSeconds: now,
  });
  return { queue, director };
}

/** A voted person standing about after voting, out of the line. */
function idleVoter(director: PollingPopulationDirector, queue: QueueSystem) {
  const civ = director.civilians[0]!;
  queue.unregisterCivilian(civ.id);
  civ.hasVoted = true;
  civ.hasBallot = false;
  civ.state = 'staying_to_observe';
  civ.dwellDeadline = Infinity;
  return civ;
}

function finishVoting(director: PollingPopulationDirector, civ: PollingPopulationDirector['civilians'][number]) {
  (director as unknown as { queue: QueueSystem }).queue.unregisterCivilian(civ.id);
  civ.hasVoted = true;
  civ.state = 'loitering';
}

describe('withdrawing from the player (Prompt 43)', () => {
  it('a voted, idle person walks out at once and returns later with the same identity and no second vote', () => {
    let now = 3600;
    const { director, queue } = makeDirector(() => now);
    const civ = idleVoter(director, queue);
    const npcId = director.roster.idForBody(civ.id);

    director.withdrawFromPlayer(civ.id);
    expect(civ.state).toBe('leaving');
    expect(civ.returnAt).toBe(3600 + WITHDRAW_RETURN_SECONDS);

    civ.state = 'departed'; // reached the exit
    director.update(1);
    expect(director.civilians.find((c) => c.id === civ.id)).toBeUndefined();
    expect(director.roster.availability(npcId!)).toBe('away');

    now = 3600 + WITHDRAW_RETURN_SECONDS + 5;
    director.update(1);
    const back = director.civilians.find((c) => c.id === civ.id);
    expect(back).toBeDefined();
    expect(back!.hasReturned).toBe(true);
    expect(back!.hasVoted).toBe(true);
    expect(director.roster.idForBody(civ.id)).toBe(npcId);
  });

  it('waits while a conversation (or any owner) holds them, then leaves once released', () => {
    const now = 3600;
    const { director, queue } = makeDirector(() => now);
    const civ = idleVoter(director, queue);
    civ.hold(30, 'dialogue');

    director.withdrawFromPlayer(civ.id);
    expect(civ.state).toBe('staying_to_observe');
    director.update(0.1);
    expect(civ.state).toBe('staying_to_observe');

    civ.releaseHold(); // the conversation closed
    director.update(0.1);
    expect(civ.state).toBe('leaving');
  });

  it('someone chatting before they have voted also steps away, and comes back to vote', () => {
    let now = 3600;
    const { director, queue } = makeDirector(() => now);
    const civ = director.civilians[0]!;
    queue.unregisterCivilian(civ.id);
    civ.hasVoted = false;
    civ.state = 'socializing';

    director.withdrawFromPlayer(civ.id);
    expect(civ.state).toBe('leaving');
    civ.state = 'departed';
    director.update(1);
    now += WITHDRAW_RETURN_SECONDS + 5;
    director.update(1);
    const back = director.civilians.find((c) => c.id === civ.id)!;
    expect(back.hasVoted).toBe(false);
    expect(back.state).toBe('arriving');
  });

  it('never pulls someone out of the line: a queued person leaves only after voting', () => {
    const now = 3600;
    const { director } = makeDirector(() => now);
    const civ = director.civilians.find((c) => !c.hasVoted && (c.state === 'queued' || c.state === 'moving_forward'))!;
    expect(civ).toBeDefined();
    const stateBefore = civ.state;

    director.withdrawFromPlayer(civ.id);
    director.update(0.1);
    expect(civ.state).not.toBe('leaving');
    expect(['queued', 'moving_forward', stateBefore]).toContain(civ.state);

    // Voted and standing about afterwards: now they walk off.
    finishVoting(director, civ);
    director.update(0.1);
    expect(civ.state).toBe('leaving');
  });

  it('is idempotent and reset clears anyone still waiting to leave', () => {
    const now = 3600;
    const { director, queue } = makeDirector(() => now);
    const civ = idleVoter(director, queue);
    civ.hold(30, 'dialogue');
    director.withdrawFromPlayer(civ.id);
    director.withdrawFromPlayer(civ.id);
    director.reset();
    const fresh = director.civilians.find((c) => c.id === civ.id);
    if (fresh) {
      fresh.hasVoted = true;
      fresh.state = 'staying_to_observe';
    }
    director.update(0.1);
    expect(fresh?.state ?? 'staying_to_observe').not.toBe('leaving');
  });
});
