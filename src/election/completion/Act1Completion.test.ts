import { describe, expect, it } from 'vitest';
import { ActStateMachine } from '../ActStateMachine';
import { BallotSelection } from '../ballot/BallotSelection';
import { OfficialService } from '../officials/OfficialService';
import { QueueSystem } from '../queue/QueueSystem';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { Act1Completion } from './Act1Completion';

const SETTINGS = { confirmationSeconds: 2, messageSeconds: 10 };

function rig() {
  const progress = new ActStateMachine({ strict: true });
  progress.transitionToPhase('arrival');
  progress.transitionToPhase('tutorial');
  progress.transitionToPhase('queue');
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: { civilianCount: 0, releaseIntervalSeconds: 5, civilianSpeed: 1.6, arriveRadius: 1, driftDistance: 8, driftGraceSeconds: 5 },
  });
  const officials = new OfficialService(queue, progress);
  const selection = new BallotSelection(officials);
  const completion = new Act1Completion(officials, progress, SETTINGS);
  queue.joinPlayer();
  const front = queue.slotPose(0);
  queue.update(0.1, front.x, front.z);
  const tick = (s: number) => {
    for (let i = 0; i < Math.round(s / 0.05); i++) completion.update(0.05);
  };
  const castVote = () => {
    officials.accreditPlayer();
    officials.collectBallot();
    selection.open();
    selection.select(selection.parties[0]!.id);
    selection.confirm();
    return officials.depositBallot();
  };
  return { progress, officials, selection, completion, tick, castVote };
}

describe('Act1Completion', () => {
  it('does nothing before the vote is cast', () => {
    const { completion, progress, tick } = rig();
    tick(30);
    expect(completion.status).toBe('idle');
    expect(progress.phase).toBe('queue');
    expect(completion.isMessageVisible).toBe(false);
    expect(completion.handoffReady).toBe(false);
  });

  it('normal completion: confirm, then complete phase, then message; handoff becomes ready', () => {
    const { completion, progress, castVote, tick } = rig();
    const completed: unknown[] = [];
    completion.events.on('completed', (p) => completed.push(p));
    expect(castVote()).toBe(true);
    expect(progress.phase).toBe('ballot_cast');
    expect(completion.status).toBe('confirming');
    expect(completion.isMessageVisible).toBe(false);
    tick(1.5);
    expect(progress.phase).toBe('ballot_cast');
    expect(completed).toHaveLength(0);
    tick(0.6);
    expect(progress.phase).toBe('complete');
    expect(completion.isComplete).toBe(true);
    expect(completion.isMessageVisible).toBe(true);
    expect(completion.handoffReady).toBe(true);
    expect(completed).toEqual([{}]);
  });

  it('does not start Act 2 on its own', () => {
    const { completion, progress, castVote, tick } = rig();
    castVote();
    tick(60);
    expect(completion.handoffReady).toBe(true);
    expect(progress.act).toBe('act1_vote');
    expect(progress.phase).toBe('complete');
  });

  it('fires completed exactly once, however long it runs or how often deposit is attempted', () => {
    const { completion, officials, castVote, tick } = rig();
    let n = 0;
    let phaseChanges = 0;
    completion.events.on('completed', () => n++);
    castVote();
    expect(officials.depositBallot()).toBe(false); // repeated deposit during confirmation
    tick(3);
    expect(officials.depositBallot()).toBe(false); // repeated deposit after completion
    expect(officials.recordVoteCast()).toBe(false);
    tick(60);
    completion.events.on('changed', () => phaseChanges++);
    tick(5);
    expect(n).toBe(1);
    expect(phaseChanges).toBe(0);
  });

  it('ignores a stray second voteCast event, during or after completion', () => {
    const { completion, officials, castVote, tick } = rig();
    let n = 0;
    completion.events.on('completed', () => n++);
    castVote();
    tick(1);
    officials.events.emit('voteCast', { at: 0 });
    tick(2.5);
    expect(completion.status).toBe('complete');
    officials.events.emit('voteCast', { at: 0 });
    tick(10);
    expect(n).toBe(1);
    expect(completion.status).toBe('complete');
  });

  it('message dismisses cleanly: by player, and by timeout, once each', () => {
    const a = rig();
    let dismissed = 0;
    a.completion.events.on('messageDismissed', () => dismissed++);
    a.castVote();
    a.tick(2.2);
    expect(a.completion.isMessageVisible).toBe(true);
    a.completion.dismissMessage();
    a.completion.dismissMessage();
    expect(a.completion.isMessageVisible).toBe(false);
    expect(dismissed).toBe(1);
    expect(a.completion.isComplete).toBe(true); // dismissing the card does not undo completion
    a.tick(30);
    expect(dismissed).toBe(1);

    const b = rig();
    b.castVote();
    b.tick(2.2);
    b.tick(9);
    expect(b.completion.isMessageVisible).toBe(true);
    b.tick(1.5);
    expect(b.completion.isMessageVisible).toBe(false);
  });

  it('reset mid-confirmation cancels it; reset after completion clears everything and allows a clean second run', () => {
    const a = rig();
    a.castVote();
    a.tick(1);
    a.officials.reset();
    a.tick(10);
    expect(a.completion.status).toBe('idle');
    expect(a.completion.isMessageVisible).toBe(false);

    const b = rig();
    b.castVote();
    b.tick(2.2);
    expect(b.completion.isComplete).toBe(true);
    b.progress.reset();
    b.officials.reset();
    expect(b.completion.status).toBe('idle');
    expect(b.completion.isMessageVisible).toBe(false);
    expect(b.completion.handoffReady).toBe(false);
    expect(b.progress.phase).toBe('setup');
  });

  it('carries no vote information in any event', () => {
    const { completion, selection, castVote, tick } = rig();
    const payloads: unknown[] = [];
    for (const k of ['completed', 'messageDismissed', 'changed'] as const) completion.events.on(k, (p) => payloads.push(p));
    castVote();
    tick(3);
    completion.dismissMessage();
    expect(payloads.length).toBeGreaterThan(0);
    for (const p of payloads) expect(p).toEqual({});
    expect(selection.hasLockedChoice).toBe(true);
  });

  it('keeps no listeners after dispose', () => {
    const { completion, officials, progress } = rig();
    const o = officials.events.listenerCount('voteCast');
    const r = progress.events.listenerCount('reset');
    completion.dispose();
    expect(officials.events.listenerCount('voteCast')).toBe(o - 1);
    expect(progress.events.listenerCount('reset')).toBe(r - 1);
  });
});

describe('Act1Completion: resuming from a checkpoint', () => {
  function resumeAt(phase: 'ballot_cast' | 'complete') {
    const r = rig();
    // Game order: services exist, then the checkpoint is applied (no voteCast is emitted on resume).
    r.officials.restoreState({ isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true });
    r.progress.restorePhase(phase);
    return r;
  }

  it('resumed just after the deposit: the confirmation finishes and Act 1 completes', () => {
    const { completion, progress, tick } = resumeAt('ballot_cast');
    expect(completion.status).toBe('confirming');
    tick(3);
    expect(progress.phase).toBe('complete');
    expect(completion.isComplete).toBe(true);
    expect(completion.handoffReady).toBe(true);
  });

  it('resumed at complete: the handoff is ready straight away and the card does not come back', () => {
    const r = rig();
    let completed = 0;
    r.completion.events.on('completed', () => completed++);
    r.officials.restoreState({ isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true });
    r.progress.restorePhase('complete');
    expect(r.completion.isComplete).toBe(true);
    expect(r.completion.handoffReady).toBe(true);
    expect(r.completion.isMessageVisible).toBe(false);
    expect(completed).toBe(1);
    r.tick(30);
    expect(completed).toBe(1);
  });

  it('a phase restored before the vote does not start the confirmation', () => {
    const r = rig();
    r.progress.restorePhase('voting');
    r.tick(5);
    expect(r.completion.status).toBe('idle');
  });
});
