import { describe, expect, it } from 'vitest';
import { ActStateMachine } from '../ActStateMachine';
import { QueueSystem } from '../queue/QueueSystem';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { OfficialService } from './OfficialService';

function setup(civilianCount = 2): {
  service: OfficialService;
  queue: QueueSystem;
  progress: ActStateMachine;
} {
  const progress = new ActStateMachine({ strict: true });
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: {
      civilianCount,
      releaseIntervalSeconds: 5,
      civilianSpeed: 1.6,
      arriveRadius: 1.0,
      driftDistance: 8,
      driftGraceSeconds: 5,
    },
  });
  const service = new OfficialService(queue, progress);
  return { service, queue, progress };
}

describe('OfficialService: eligibility', () => {
  it('accreditation official is inactive before player reaches the front of the queue', () => {
    const { service, queue, progress } = setup();

    // Advance to queue phase
    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    // Not queued yet
    expect(service.isAccreditationEligible()).toBe(false);
    expect(service.isBallotEligible()).toBe(false);

    // Join at back (slot 3)
    queue.joinPlayer();
    expect(service.isAccreditationEligible()).toBe(false);
    expect(service.isBallotEligible()).toBe(false);
  });

  it('accreditation official is inactive if act phase does not allow it', () => {
    const { service, queue, progress } = setup(0);
    // Even if player is at front of queue in setup/arrival/tutorial phase:
    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    expect(progress.phase).toBe('setup');
    expect(queue.canAccredit).toBe(true);
    expect(service.isAccreditationEligible()).toBe(false);
  });

  it('accreditation official becomes active when player is at front and phase allows', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    expect(queue.canAccredit).toBe(true);
    expect(service.isAccreditationEligible()).toBe(true);
    expect(service.isBallotEligible()).toBe(false);
  });

  it('accreditation official becomes inactive after accreditation, and ballot official becomes active', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    expect(service.isAccreditationEligible()).toBe(true);

    // Accredit player
    const accredited = service.accreditPlayer();
    expect(accredited).toBe(true);
    expect(service.isAccredited).toBe(true);

    // Accreditation official is now inactive
    expect(service.isAccreditationEligible()).toBe(false);

    // Ballot official is now active
    expect(service.isBallotEligible()).toBe(true);
    expect(progress.phase).toBe('accreditation');
  });

  it('ballot official is inactive after ballot is received', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    service.accreditPlayer();
    expect(service.isBallotEligible()).toBe(true);

    // Collect ballot
    const collected = service.collectBallot();
    expect(collected).toBe(true);
    expect(service.hasBallot).toBe(true);
    expect(progress.phase).toBe('ballot_received');

    // Both officials are now inactive
    expect(service.isAccreditationEligible()).toBe(false);
    expect(service.isBallotEligible()).toBe(false);
  });

  it('prevents duplicate accreditation and duplicate ballot collection', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    expect(service.accreditPlayer()).toBe(true);
    expect(service.accreditPlayer()).toBe(false);

    expect(service.collectBallot()).toBe(true);
    expect(service.collectBallot()).toBe(false);
  });

  it('reset restores eligibility states and clears flags cleanly', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    service.accreditPlayer();
    service.collectBallot();
    expect(service.isAccredited).toBe(true);
    expect(service.hasBallot).toBe(true);

    service.reset();
    expect(service.isAccredited).toBe(false);
    expect(service.hasBallot).toBe(false);
    expect(service.ballot).toBeNull();
    expect(service.hasVoted).toBe(false);
    expect(service.isBallotEligible()).toBe(false);
    expect(service.canVote()).toBe(false);
  });

  it('creates an authoritative BallotRecord with serial number and neutral parties', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    let collectedEventBallot: unknown = null;
    service.events.on('ballotCollected', ({ ballot }) => {
      collectedEventBallot = ballot;
    });

    service.accreditPlayer();
    const ok = service.collectBallot();
    expect(ok).toBe(true);

    const ballot = service.ballot;
    expect(ballot).not.toBeNull();
    expect(ballot?.serialNumber).toMatch(/^PU01-2026-\d{4}$/);
    expect(ballot?.isCast).toBe(false);
    expect(ballot?.parties.length).toBeGreaterThanOrEqual(4);
    expect(collectedEventBallot).toBe(ballot);
  });

  it('canVote() gates voting on holding a ballot and not having already voted', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    expect(service.canVote()).toBe(false);

    service.accreditPlayer();
    expect(service.canVote()).toBe(false);

    service.collectBallot();
    expect(progress.phase).toBe('ballot_received');
    expect(service.canVote()).toBe(true);

    let voteCastEmitted = false;
    service.events.on('voteCast', () => {
      voteCastEmitted = true;
    });

    expect(service.recordVoteCast()).toBe(true);
    expect(voteCastEmitted).toBe(true);
    expect(service.hasBallot).toBe(false);
    expect(service.hasVoted).toBe(true);
    expect(service.ballot?.isCast).toBe(true);
    expect(service.canVote()).toBe(false);
    expect(service.isBallotEligible()).toBe(false);
  });

  it('maintains strict state separation between hasBallot, hasSelectedVote, and hasVoted', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    // 1. Initial: none are true
    expect(service.hasBallot).toBe(false);
    expect(service.hasSelectedVote).toBe(false);
    expect(service.hasVoted).toBe(false);
    expect(service.canEnterBooth()).toBe(false);
    expect(service.canDepositBallot()).toBe(false);

    // 2. Accredited and ballot collected
    service.accreditPlayer();
    service.collectBallot();
    expect(service.hasBallot).toBe(true);
    expect(service.hasSelectedVote).toBe(false);
    expect(service.hasVoted).toBe(false);
    expect(service.canEnterBooth()).toBe(true);
    expect(service.canDepositBallot()).toBe(false);

    // 3. Marked in voting booth
    const partyId = service.ballot!.parties[0]!.id;
    const marked = service.markBallot(partyId);
    expect(marked).toBe(true);
    expect(service.hasBallot).toBe(true);
    expect(service.hasSelectedVote).toBe(true);
    expect(service.hasVoted).toBe(false);
    expect(service.ballot?.selectedPartyId).toBe(partyId);
    expect(progress.phase).toBe('voting');
    expect(service.canEnterBooth()).toBe(false);
    expect(service.canDepositBallot()).toBe(true);

    // 4. Deposited in ballot box
    const deposited = service.depositBallot();
    expect(deposited).toBe(true);
    expect(service.hasBallot).toBe(false);
    expect(service.hasSelectedVote).toBe(true);
    expect(service.hasVoted).toBe(true);
    expect(progress.phase).toBe('ballot_cast');
    expect(service.canEnterBooth()).toBe(false);
    expect(service.canDepositBallot()).toBe(false);
    // Privacy: the paper is in the box, so the mark is no longer readable from the record.
    expect(service.ballot?.isCast).toBe(true);
    expect(service.ballot?.selectedPartyId).toBeNull();

    // 5. Duplicate deposit is prevented
    expect(service.depositBallot()).toBe(false);

    // 6. Reset clears all three states independently
    service.reset();
    expect(service.hasBallot).toBe(false);
    expect(service.hasSelectedVote).toBe(false);
    expect(service.hasVoted).toBe(false);
    expect(service.ballot).toBeNull();
  });

  it('depositBallot enforces preconditions: prevents early, no-ballot, and duplicate deposits', () => {
    const { service, queue, progress } = setup(0);

    progress.transitionToPhase('arrival');
    progress.transitionToPhase('tutorial');
    progress.transitionToPhase('queue');

    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);

    // 1. Without ballot: deposit fails
    expect(service.canDepositBallot()).toBe(false);
    expect(service.depositBallot()).toBe(false);

    // 2. With ballot collected but not marked: early deposit fails
    service.accreditPlayer();
    service.collectBallot();
    expect(service.canDepositBallot()).toBe(false);
    expect(service.depositBallot()).toBe(false);

    // 3. Marked in voting booth: deposit succeeds
    service.markBallot(service.ballot!.parties[0]!.id);
    expect(service.canDepositBallot()).toBe(true);

    let voteCastEmitted = false;
    service.events.on('voteCast', () => {
      voteCastEmitted = true;
    });

    expect(service.depositBallot()).toBe(true);
    expect(voteCastEmitted).toBe(true);
    expect(progress.phase).toBe('ballot_cast');

    // 4. Duplicate deposit fails
    expect(service.canDepositBallot()).toBe(false);
    expect(service.depositBallot()).toBe(false);
  });
});
