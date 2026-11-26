import { describe, it, expect, beforeEach } from 'vitest';
import { CheckpointStore } from './CheckpointStore';
import { MemoryStorage, SettingsStore } from '../settings/SettingsStore';
import { ActStateMachine } from '../../election/ActStateMachine';
import { OfficialService } from '../../election/officials/OfficialService';
import { QueueSystem } from '../../election/queue/QueueSystem';
import { BallotSelection } from '../../election/ballot/BallotSelection';
import {
  getObservationPoses,
  getPollingStationPoses,
  getQueueDepartureRoute,
  getQueueSlotPoses,
  getVoterExitRoute,
  getMarker,
} from '../../world/markers';
import { CollisionWorld } from '../../world/collision';
import { config } from '../config';

describe('Act 1 Checkpoint and Resume Integration', () => {
  let storage: MemoryStorage;
  let checkpointStore: CheckpointStore;
  let settingsStore: SettingsStore;
  let progress: ActStateMachine;
  let queue: QueueSystem;
  let officials: OfficialService;
  let ballotSelection: BallotSelection;

  beforeEach(() => {
    storage = new MemoryStorage();
    checkpointStore = new CheckpointStore({ storage });
    settingsStore = new SettingsStore({ storage });
    progress = new ActStateMachine({ strict: false });
    queue = new QueueSystem({
      slots: getQueueSlotPoses(),
      departureRoute: getQueueDepartureRoute(),
      stations: getPollingStationPoses(),
      exitRoute: getVoterExitRoute(),
      observationPoses: getObservationPoses(),
      settings: config.queue,
      collision: new CollisionWorld(),
    });
    officials = new OfficialService(queue, progress);
    ballotSelection = new BallotSelection(officials);
  });

  it('resumes accurately from an accreditation checkpoint', () => {
    // 1. Simulate accreditation completion
    checkpointStore.save({
      phase: 'accreditation',
      isAccredited: true,
      hasBallot: false,
      hasSelectedVote: false,
      hasVoted: false,
      spawnId: 'accreditation_point',
    });

    // 2. Reconstruct in a new session
    const restoredCP = checkpointStore.state!;
    expect(restoredCP).not.toBeNull();
    expect(restoredCP.phase).toBe('accreditation');
    expect(restoredCP.isAccredited).toBe(true);

    progress.restorePhase(restoredCP.phase);
    officials.restoreState(restoredCP);

    // Verify system states
    expect(progress.is('act1_vote', 'accreditation')).toBe(true);
    expect(officials.isAccredited).toBe(true);
    expect(officials.isAccreditationEligible()).toBe(false); // Already accredited
    expect(officials.isBallotEligible()).toBe(true); // Ready for ballot issuance
    expect(officials.hasBallot).toBe(false);
    expect(officials.canVote()).toBe(false);
    expect(officials.canDepositBallot()).toBe(false);

    const marker = getMarker(restoredCP.spawnId);
    expect(marker).toBeDefined();
    expect(marker?.id).toBe('accreditation_point');
  });

  it('resumes accurately from a ballot collected checkpoint', () => {
    // 1. Save checkpoint after ballot issuance
    checkpointStore.save({
      phase: 'ballot_received',
      isAccredited: true,
      hasBallot: true,
      hasSelectedVote: false,
      hasVoted: false,
      spawnId: 'ballot_collection_point',
    });

    // 2. Reconstruct in a new session
    const cp = checkpointStore.state!;
    progress.restorePhase(cp.phase);
    officials.restoreState(cp);

    // Verify system states
    expect(progress.is('act1_vote', 'ballot_received')).toBe(true);
    expect(officials.isAccredited).toBe(true);
    expect(officials.isBallotEligible()).toBe(false); // Already has ballot
    expect(officials.hasBallot).toBe(true);
    expect(officials.canVote()).toBe(true);
    expect(ballotSelection.canOpen).toBe(true);
    expect(officials.canDepositBallot()).toBe(false); // Ballot not marked yet
  });

  it('resumes accurately from a voted checkpoint and guarantees privacy upon deposit', () => {
    // 1. Save checkpoint after marking ballot in voting booth
    checkpointStore.save({
      phase: 'voting',
      isAccredited: true,
      hasBallot: true,
      hasSelectedVote: true,
      hasVoted: false,
      spawnId: 'voting_booth_point',
      pendingPartyId: 'fictional_party_alpha',
    });

    // 2. Reconstruct
    const cp = checkpointStore.state!;
    progress.restorePhase(cp.phase);
    officials.restoreState(cp);
    ballotSelection.restoreConfirmed();

    expect(progress.is('act1_vote', 'voting')).toBe(true);
    expect(officials.hasBallot).toBe(true);
    expect(officials.hasSelectedVote).toBe(true);
    expect(ballotSelection.canOpen).toBe(false); // Ballot already marked
    expect(officials.canDepositBallot()).toBe(true); // Ready to deposit

    // 3. Deposit ballot and save milestone
    officials.depositBallot();
    checkpointStore.save({
      phase: 'ballot_cast',
      isAccredited: true,
      hasBallot: false,
      hasSelectedVote: true,
      hasVoted: true,
      spawnId: 'ballot_deposit_point',
      pendingPartyId: 'fictional_party_alpha',
    });

    // 4. Verify privacy guarantee
    const depositedCP = checkpointStore.state!;
    expect(depositedCP.hasVoted).toBe(true);
    expect(depositedCP.pendingPartyId).toBeNull(); // Privacy: stripped upon deposit
    expect(officials.canDepositBallot()).toBe(false);
  });

  it('clearing checkpoint returns to fresh state while preserving user setup', () => {
    // Setup persisted in settings
    settingsStore.setLanguage('pcm');
    settingsStore.setAppearance({
      body: 'female',
      skinTone: 'tone_3',
      hair: 'braids',
      clothing: 'indigo_casual',
    });

    // Gameplay checkpoint saved
    checkpointStore.save({
      phase: 'accreditation',
      isAccredited: true,
      hasBallot: false,
      hasSelectedVote: false,
      hasVoted: false,
      spawnId: 'accreditation_point',
    });

    expect(checkpointStore.hasCheckpoint).toBe(true);

    // Reset run
    checkpointStore.clear();

    expect(checkpointStore.hasCheckpoint).toBe(false);
    expect(checkpointStore.state).toBeNull();

    // Setup is preserved
    expect(settingsStore.getLanguage()).toBe('pcm');
    expect(settingsStore.getAppearance().body).toBe('female');
    expect(settingsStore.getAppearance().clothing).toBe('indigo_casual');
  });
});
