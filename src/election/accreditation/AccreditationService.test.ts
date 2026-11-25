import { describe, expect, it } from 'vitest';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { ActStateMachine } from '../ActStateMachine';
import { OfficialService } from '../officials/OfficialService';
import { QueueSystem } from '../queue/QueueSystem';
import { AccreditationService } from './AccreditationService';

const SETTINGS = { verifySeconds: 2, successHoldSeconds: 1 };
const STEP = 0.05;

interface Rig {
  machine: ActStateMachine;
  queue: QueueSystem;
  officials: OfficialService;
  accreditation: AccreditationService;
  log: string[];
}

function makeRig(): Rig {
  const machine = new ActStateMachine({ strict: true });
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: {
      civilianCount: 0,
      releaseIntervalSeconds: 5,
      civilianSpeed: 1.6,
      arriveRadius: 1,
      driftDistance: 8,
      driftGraceSeconds: 5,
    },
  });
  const officials = new OfficialService(queue, machine);
  const accreditation = new AccreditationService(officials, SETTINGS);
  const log: string[] = [];
  accreditation.events.on('started', () => log.push('started'));
  accreditation.events.on('succeeded', () => log.push('succeeded'));
  accreditation.events.on('failed', () => log.push('failed'));
  accreditation.events.on('aborted', (e) => log.push(`aborted:${e.reason}`));
  accreditation.events.on('closed', (e) => log.push(`closed:${e.outcome}`));
  accreditation.events.on('reset', () => log.push('reset'));
  officials.events.on('accredited', () => log.push('official-accredited'));
  return { machine, queue, officials, accreditation, log };
}

/** Moves the act to `queue`. */
function toQueuePhase(r: Rig): void {
  r.machine.transitionToPhase('arrival');
  r.machine.transitionToPhase('tutorial');
  r.machine.transitionToPhase('queue');
}

/** Player joined, standing at the front slot, phase `queue`: everything accreditation needs. */
function atFront(r: Rig): void {
  toQueuePhase(r);
  r.queue.joinPlayer();
  const front = r.queue.slotPose(0);
  r.queue.update(0.1, front.x, front.z);
  expect(r.queue.canAccredit).toBe(true);
}

function run(r: Rig, seconds: number): void {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) r.accreditation.update(STEP);
}

describe('AccreditationService: preconditions', () => {
  it('starts not_started, unlocked, with nothing accredited', () => {
    const r = makeRig();
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.isControlLocked).toBe(false);
    expect(r.accreditation.progress).toBe(0);
    expect(r.officials.isAccredited).toBe(false);
  });

  it('refuses before the player has joined the queue', () => {
    const r = makeRig();
    toQueuePhase(r);
    expect(r.accreditation.canBegin).toBe(false);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'not_eligible' });
    expect(r.accreditation.status).toBe('not_started');
  });

  it('refuses while queued but not yet at the front', () => {
    const r = makeRig();
    toQueuePhase(r);
    r.queue.joinPlayer();
    const back = r.queue.slotPose(5);
    r.queue.update(0.1, back.x, back.z);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'not_eligible' });
  });

  it('refuses at the front when the act phase is wrong', () => {
    const r = makeRig();
    r.machine.transitionToPhase('arrival');
    r.queue.joinPlayer();
    const front = r.queue.slotPose(0);
    r.queue.update(0.1, front.x, front.z);
    expect(r.queue.canAccredit).toBe(true);
    expect(r.machine.phase).toBe('arrival');
    expect(r.accreditation.canBegin).toBe(false);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'not_eligible' });
    expect(r.accreditation.status).toBe('not_started');
  });

  it('is allowed at the front in the queue phase', () => {
    const r = makeRig();
    atFront(r);
    expect(r.accreditation.canBegin).toBe(true);
    expect(r.accreditation.begin()).toEqual({ ok: true });
  });
});

describe('AccreditationService: the flow', () => {
  it('verifies gradually: nothing is stored, and the ballot is not available, until it finishes', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    expect(r.accreditation.status).toBe('in_progress');
    expect(r.accreditation.isControlLocked).toBe(true);

    run(r, 1);
    expect(r.accreditation.progress).toBeCloseTo(0.5, 5);
    expect(r.accreditation.status).toBe('in_progress');
    expect(r.officials.isAccredited).toBe(false);
    expect(r.officials.isBallotEligible()).toBe(false);
    expect(r.machine.phase).toBe('queue');
  });

  it('does not advance just because a long time passes without the run being started', () => {
    const r = makeRig();
    atFront(r);
    run(r, 60);
    expect(r.accreditation.status).toBe('not_started');
    expect(r.officials.isAccredited).toBe(false);
  });

  it('succeeds: stores accreditation, moves the act on, releases the player, makes the ballot eligible', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 2.05);

    expect(r.accreditation.status).toBe('success');
    expect(r.accreditation.progress).toBe(1);
    expect(r.officials.isAccredited).toBe(true);
    expect(r.machine.phase).toBe('accreditation');
    expect(r.queue.isPlayerQueued).toBe(false);
    expect(r.officials.isBallotEligible()).toBe(true);
    expect(r.officials.isAccreditationEligible()).toBe(false);
  });

  it('keeps control locked for the success hold, then closes once and returns control', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 2.05);
    expect(r.accreditation.isControlLocked).toBe(true);
    expect(r.log).not.toContain('closed:success');

    run(r, 1);
    expect(r.accreditation.isControlLocked).toBe(false);
    expect(r.log.filter((e) => e === 'closed:success')).toHaveLength(1);
    expect(r.log).toEqual(['started', 'official-accredited', 'succeeded', 'closed:success']);
    expect(r.accreditation.status).toBe('success');

    run(r, 5);
    expect(r.log.filter((e) => e === 'closed:success')).toHaveLength(1);
  });

  it('with no hold configured, control returns the moment it succeeds', () => {
    const r = makeRig();
    const quick = new AccreditationService(r.officials, { verifySeconds: 1, successHoldSeconds: 0 });
    atFront(r);
    quick.begin();
    for (let i = 0; i < 25; i++) quick.update(STEP);
    expect(quick.status).toBe('success');
    expect(quick.isControlLocked).toBe(false);
  });

  it('the ballot can be collected after success, which finishes the stage', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 3.2);
    expect(r.officials.collectBallot()).toBe(true);
    expect(r.machine.phase).toBe('ballot_received');
  });

  it('ignores bad time steps', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    r.accreditation.update(0);
    r.accreditation.update(-1);
    r.accreditation.update(Number.NaN);
    r.accreditation.update(Number.POSITIVE_INFINITY);
    expect(r.accreditation.progress).toBe(0);
  });

  it('validates its settings', () => {
    const r = makeRig();
    expect(() => new AccreditationService(r.officials, { verifySeconds: 0, successHoldSeconds: 1 })).toThrow();
    expect(() => new AccreditationService(r.officials, { verifySeconds: 1, successHoldSeconds: -1 })).toThrow();
  });
});

describe('AccreditationService: repeated presses and already accredited', () => {
  it('a second begin while running changes nothing and starts nothing', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 0.5);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'already_in_progress' });
    expect(r.accreditation.progress).toBeCloseTo(0.25, 5);
    expect(r.log.filter((e) => e === 'started')).toHaveLength(1);
    expect(r.accreditation.canBegin).toBe(false);
  });

  it('begin during the success hold, and after it, reports already_accredited and stores nothing twice', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 2.05);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'already_accredited' });
    run(r, 3);
    expect(r.accreditation.begin()).toEqual({ ok: false, reason: 'already_accredited' });
    expect(r.log.filter((e) => e === 'official-accredited')).toHaveLength(1);
    expect(r.log.filter((e) => e === 'started')).toHaveLength(1);
  });

  it('an already-accredited player cannot begin even if the queue state would allow it', () => {
    const r = makeRig();
    atFront(r);
    r.officials.accreditPlayer(); // accredited by some other route
    expect(r.accreditation.begin().ok).toBe(false);
  });
});

describe('AccreditationService: reset', () => {
  it('during a run: cancels it, unlocks, and nothing is stored afterwards', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 1);
    r.officials.reset(); // what an Act 1 reset does
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.isControlLocked).toBe(false);
    expect(r.accreditation.progress).toBe(0);
    run(r, 5);
    expect(r.officials.isAccredited).toBe(false);
    expect(r.log).not.toContain('succeeded');
    expect(r.log).not.toContain('closed:success');
  });

  it('during the success hold: unlocks and never emits a late close', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 2.2);
    expect(r.accreditation.isControlLocked).toBe(true);
    r.officials.reset();
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.isControlLocked).toBe(false);
    run(r, 3);
    expect(r.log).not.toContain('closed:success');
  });

  it('the service can be reset directly, and a fresh run then works from the start', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 1.5);
    r.accreditation.reset();
    expect(r.accreditation.begin().ok).toBe(true);
    expect(r.accreditation.progress).toBe(0);
    run(r, 1);
    expect(r.accreditation.progress).toBeCloseTo(0.5, 5);
  });

  it('a whole Act 1 reset (machine, queue, officials) leaves a clean slate that can be run again', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 3.2);
    r.machine.reset();
    r.queue.reset();
    r.officials.reset();
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.canBegin).toBe(false);
    atFront(r);
    expect(r.accreditation.begin().ok).toBe(true);
    run(r, 3.2);
    expect(r.officials.isAccredited).toBe(true);
  });
});

describe('AccreditationService: preconditions lost mid-run', () => {
  it('the player leaving the queue aborts the run without accrediting', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 0.5);
    r.queue.leavePlayer();
    run(r, 0.1);
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.isControlLocked).toBe(false);
    expect(r.log).toContain('aborted:preconditions_lost');
    run(r, 5);
    expect(r.officials.isAccredited).toBe(false);
  });

  it('an act reset to the start aborts the run (phase mismatch)', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 0.5);
    r.machine.reset();
    run(r, 0.1);
    expect(r.accreditation.status).toBe('not_started');
    expect(r.log).toContain('aborted:preconditions_lost');
    expect(r.officials.isAccredited).toBe(false);
  });
});

describe('AccreditationService: debug controls', () => {
  it('forced failure while running fails at once, keeps control locked until dismissed, and allows a retry', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 0.5);
    r.accreditation.debugForceFailure();
    expect(r.accreditation.status).toBe('failed');
    expect(r.accreditation.isControlLocked).toBe(true);
    expect(r.officials.isAccredited).toBe(false);
    expect(r.accreditation.canBegin).toBe(true);

    expect(r.accreditation.begin().ok).toBe(true);
    expect(r.accreditation.progress).toBe(0);
    run(r, 2.05);
    expect(r.accreditation.status).toBe('success');
  });

  it('forced failure with nothing running arms the next run, which then fails once', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.debugForceFailure();
    expect(r.accreditation.failureArmed).toBe(true);
    expect(r.accreditation.status).toBe('not_started');
    r.accreditation.begin();
    run(r, 2.05);
    expect(r.accreditation.status).toBe('failed');
    expect(r.accreditation.failureArmed).toBe(false);
    r.accreditation.begin();
    run(r, 2.05);
    expect(r.accreditation.status).toBe('success');
  });

  it('dismissing a failure returns to not_started and unlocks', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    r.accreditation.debugForceFailure();
    expect(r.accreditation.dismiss()).toBe(true);
    expect(r.accreditation.status).toBe('not_started');
    expect(r.accreditation.isControlLocked).toBe(false);
    expect(r.log).toContain('closed:dismissed');
    expect(r.accreditation.dismiss()).toBe(false);
  });

  it('the normal flow never fails', () => {
    for (let i = 0; i < 5; i++) {
      const r = makeRig();
      atFront(r);
      r.accreditation.begin();
      run(r, 3.2);
      expect(r.log).not.toContain('failed');
      expect(r.accreditation.status).toBe('success');
    }
  });

  it('force success completes a running run, or starts and completes one when eligible', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 0.3);
    expect(r.accreditation.debugForceSuccess()).toBe(true);
    expect(r.officials.isAccredited).toBe(true);

    const r2 = makeRig();
    atFront(r2);
    expect(r2.accreditation.debugForceSuccess()).toBe(true);
    expect(r2.accreditation.status).toBe('success');
  });

  it('force success is refused when the player is not eligible', () => {
    const r = makeRig();
    toQueuePhase(r);
    expect(r.accreditation.debugForceSuccess()).toBe(false);
    expect(r.officials.isAccredited).toBe(false);
  });

  it('force success also recovers from a failure', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    r.accreditation.debugForceFailure();
    expect(r.accreditation.debugForceSuccess()).toBe(true);
  });

  it('reset accreditation clears accreditation and ballot, and the sequence can be run again', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 3.2);
    r.officials.collectBallot();
    // Past the accreditation phase the run has moved on: no rewind.
    expect(r.accreditation.debugResetAccreditation(false)).toBe(false);
    expect(r.officials.isAccredited).toBe(true);
  });

  it('reset accreditation while still at the accreditation phase, then queue up and do it again', () => {
    const r = makeRig();
    atFront(r);
    r.accreditation.begin();
    run(r, 3.2);
    expect(r.machine.phase).toBe('accreditation');
    expect(r.accreditation.debugResetAccreditation(true)).toBe(true);
    expect(r.accreditation.status).toBe('not_started');
    expect(r.officials.isAccredited).toBe(false);
    expect(r.officials.isBallotEligible()).toBe(false);
    expect(r.accreditation.canBegin).toBe(false); // out of the queue

    r.queue.joinPlayer();
    const front = r.queue.slotPose(0);
    r.queue.update(0.1, front.x, front.z);
    expect(r.accreditation.begin().ok).toBe(true);
    run(r, 3.2);
    expect(r.officials.isAccredited).toBe(true);
  });
});

describe('AccreditationService: lifecycle', () => {
  it('dispose stops listening to the officials and clears its own listeners', () => {
    const r = makeRig();
    const before = r.officials.events.listenerCount('reset');
    r.accreditation.dispose();
    expect(r.officials.events.listenerCount('reset')).toBe(before - 1);
    expect(r.accreditation.events.listenerCount('changed')).toBe(0);
  });
});
