import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { config } from '../core/config';
import { CheckpointStore } from '../core/checkpoint/CheckpointStore';
import { DifficultyService } from '../core/difficulty/DifficultyService';
import { MemoryStorage } from '../core/settings/SettingsStore';
import { PollingPopulationDirector } from '../npc/PollingPopulationDirector';
import { CollisionWorld } from '../world/collision';
import { PollingUnitBlockout } from '../world/PollingUnitBlockout';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
} from '../world/markers';
import { ActStateMachine } from './ActStateMachine';
import { VoterAssistance } from './assistance/VoterAssistance';
import { BallotSelection } from './ballot/BallotSelection';
import { CivicMetric } from './civic/CivicMetric';
import { Act1Completion } from './completion/Act1Completion';
import { OfficialService } from './officials/OfficialService';
import { QueueSystem } from './queue/QueueSystem';
import { ProceduralScenarioDirector } from './scenarios/ProceduralScenarioDirector';
import { TutorialProgression } from './tutorial/TutorialProgression';
import { Act2Entry } from './act2/Act2Entry';

/**
 * The Act 1 -> Act 2 handoff contract, end to end on the real services (no rendering):
 * the player votes for real, Act 2 begins with `advanceAct()`, and the polling unit carries on
 * as it was. Nothing here is Act 2 gameplay; it only proves Act 1 leaves the world ready for it.
 */

const DT = 0.05;
const blockout = new PollingUnitBlockout();
const world = new CollisionWorld(blockout.colliders);
afterAll(() => blockout.dispose());
afterEach(() => vi.restoreAllMocks());

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildPollingUnit() {
  const progress = new ActStateMachine({ strict: true });
  const difficulty = new DifficultyService({ initial: 'hard' });
  const profile = () => difficulty.profile;
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    settings: config.queue,
    collision: world,
  });
  const population = new PollingPopulationDirector({
    queue,
    config: config.population,
    stations: getPollingStationPoses(),
    exitRoute: getVoterExitRoute(),
    observationPoses: getObservationPoses(),
    arrivalPressure: profile,
  });
  const assistance = new VoterAssistance();
  const scenarios = new ProceduralScenarioDirector({
    queue,
    population,
    assistance,
    tuning: config.scenarios,
    canStart: () => true,
    pressure: profile,
  });
  const civic = new CivicMetric({ ...config.civic, lossMultiplier: () => profile().trustLossMultiplier });
  const officials = new OfficialService(queue, progress);
  const selection = new BallotSelection(officials);
  const completion = new Act1Completion(officials, progress, config.completion);
  const act2 = new Act2Entry(progress, completion);
  const tutorial = new TutorialProgression({
    machine: progress,
    signals: () => ({ travelled: 0, looked: 0, inArrivalZone: false, queued: queue.isPlayerQueued }),
    thresholds: { moveDistance: 1, lookRadians: 1, hintDelaySeconds: 5 },
  });
  const player = { x: 0, z: 25 };
  const step = (seconds: number) => {
    for (let t = 0; t < seconds; t += DT) {
      const pose = queue.playerSlotPose();
      if (pose) {
        player.x = pose.x;
        player.z = pose.z + 0.4;
      }
      queue.update(DT, player.x, player.z);
      population.update(DT);
      scenarios.update(DT);
      assistance.update(DT, player.x, player.z);
      completion.update(DT);
      tutorial.update(DT);
    }
  };
  return { progress, difficulty, queue, population, scenarios, civic, officials, selection, completion, act2, tutorial, step };
}

/** Plays Act 1 through the real services: arrive, queue, accredit, collect, mark, deposit, completion. */
function playAct1(pu: ReturnType<typeof buildPollingUnit>): void {
  const { progress, difficulty, queue, officials, selection, completion, step } = pu;
  progress.transitionToPhase('arrival');
  difficulty.lock();
  progress.transitionToPhase('tutorial');
  step(20);
  progress.transitionToPhase('queue');
  expect(queue.joinPlayer().ok).toBe(true);
  for (let t = 0; t < 400 && !queue.canAccredit; t += 0.5) step(0.5);
  expect(queue.canAccredit).toBe(true);
  expect(officials.accreditPlayer()).toBe(true);
  expect(officials.collectBallot()).toBe(true);
  expect(selection.open().ok).toBe(true);
  selection.select(selection.parties[1]!.id);
  expect(selection.confirm()).toBe(true);
  expect(officials.depositBallot()).toBe(true);
  step(config.completion.confirmationSeconds + 0.5);
  expect(completion.isComplete).toBe(true);
}

describe('Act 1 -> Act 2 handoff', () => {
  it('Act 2 begins from a completed Act 1 and the polling unit carries on exactly as it was', () => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(11));
    const pu = buildPollingUnit();
    playAct1(pu);
    const { progress, difficulty, queue, population, scenarios, civic, officials, completion, act2, tutorial } = pu;

    // Handoff point: Act 1 is complete, but Act 2 waits while the completion card is up.
    expect(progress.is('act1_vote', 'complete')).toBe(true);
    expect(completion.handoffReady).toBe(true);
    expect(completion.isMessageVisible).toBe(true);
    expect(progress.act).toBe('act1_vote');
    const actChanges: unknown[] = [];
    let started = 0;
    progress.events.on('actChanged', (e) => actChanges.push(e));
    act2.events.on('started', () => started++);
    const before = { civic: civic.value, level: difficulty.level, civilians: population.civilians.length };
    completion.dismissMessage(); // the player taps OK (or the card times out)
    expect(started).toBe(1);
    expect(actChanges).toEqual([{ from: 'act1_vote', to: 'act2_polling', phase: 'observe_polling' }]);
    expect(progress.state).toEqual({ act: 'act2_polling', phase: 'observe_polling' });
    expect(completion.isComplete).toBe(true); // Act 1 stays complete

    // Nothing was torn down by the act change.
    expect(population.civilians.length).toBe(before.civilians);
    expect(civic.value).toBe(before.civic);
    expect(difficulty.level).toBe(before.level);
    expect(difficulty.isLocked).toBe(true);
    expect(tutorial.isCompleted).toBe(true);

    // Voting state: Act 2 may know the player voted, never how.
    expect(officials.hasVoted).toBe(true);
    expect(officials.ballot?.selectedPartyId ?? null).toBeNull();
    expect(officials.canVote()).toBe(false);
    expect(officials.isAccreditationEligible()).toBe(false);

    // The population keeps living on its own through Act 2.
    let arrived = 0;
    let departed = 0;
    let released = 0;
    population.events.on('civilianArrived', () => arrived++);
    population.events.on('civilianDeparted', () => departed++);
    queue.events.on('civilianReleased', () => released++);
    pu.step(120);
    // An Act 2 system moves the dominant phase; the world does not care which one it is.
    expect(progress.transitionToPhase('pressure_building')).toBe(true);
    expect(progress.transitionToPhase('incident_response')).toBe(true);
    pu.step(120);
    expect(arrived).toBeGreaterThan(3);
    expect(departed).toBeGreaterThan(0);
    // Including a player who stands still in the lane in front of the desk (where the voting left them).
    expect(released).toBeGreaterThan(3);
    expect(() => scenarios.snapshot()).not.toThrow();

    // The civic metric is still live for later systems.
    const seen: number[] = [];
    civic.events.on('changed', ({ delta }) => seen.push(delta));
    civic.penalize(1, 'act2_probe');
    expect(seen.length).toBe(1);

    // And the whole run can still be replayed from Act 2.
    progress.reset();
    expect(progress.state).toEqual({ act: 'act1_vote', phase: 'setup' });
    expect(completion.status).toBe('idle');
  });

  it('the card timing out also starts Act 2', () => {
    vi.spyOn(Math, 'random').mockImplementation(seeded(5));
    const pu = buildPollingUnit();
    playAct1(pu);
    expect(pu.progress.act).toBe('act1_vote');
    pu.step(config.completion.messageSeconds + 0.5);
    expect(pu.progress.state).toEqual({ act: 'act2_polling', phase: 'observe_polling' });
  });

  it('a run saved in Act 2 resumes in Act 2, in the same phase, with Act 1 complete', () => {
    const storage = new MemoryStorage();
    new CheckpointStore({ storage }).save({
      act: 'act2_polling', phase: 'stabilization', isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point',
    });
    const pu = buildPollingUnit();
    let started = 0;
    pu.act2.events.on('started', () => started++);
    const cp = new CheckpointStore({ storage }).state!;
    pu.officials.restoreState(cp);
    pu.progress.restore(cp);
    expect(pu.progress.state).toEqual({ act: 'act2_polling', phase: 'stabilization' });
    expect(pu.completion.isComplete).toBe(true);
    expect(pu.completion.isMessageVisible).toBe(false);
    expect(pu.officials.hasVoted).toBe(true);
    expect(started).toBe(1);
    pu.step(5);
    expect(pu.progress.state).toEqual({ act: 'act2_polling', phase: 'stabilization' }); // nothing re-runs Act 1 or re-enters Act 2
  });

  it('a reloaded, completed run can still hand off to Act 2', () => {
    const storage = new MemoryStorage();
    const saved = new CheckpointStore({ storage });
    saved.save({
      phase: 'complete',
      isAccredited: true,
      hasBallot: false,
      hasSelectedVote: true,
      hasVoted: true,
      spawnId: 'ballot_deposit_point',
      pendingPartyId: 'fictional_party_alpha',
    });

    const pu = buildPollingUnit();
    const cp = new CheckpointStore({ storage }).state!;
    expect(cp.act).toBe('act1_vote');
    expect(cp.pendingPartyId).toBeNull();
    // Same order as Game: services exist, then the checkpoint is applied.
    pu.officials.restoreState(cp);
    pu.progress.restore(cp);
    // Resumed at complete there is no card, so Act 2 starts straight away.
    expect(pu.progress.state).toEqual({ act: 'act2_polling', phase: 'observe_polling' });
    expect(pu.completion.isComplete).toBe(true);
  });
});
