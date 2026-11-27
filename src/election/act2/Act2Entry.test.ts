import { describe, expect, it } from 'vitest';
import { ActStateMachine } from '../ActStateMachine';
import { BallotSelection } from '../ballot/BallotSelection';
import { Act1Completion } from '../completion/Act1Completion';
import { OfficialService } from '../officials/OfficialService';
import { QueueSystem } from '../queue/QueueSystem';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { Act2Entry } from './Act2Entry';

function rig() {
  const progress = new ActStateMachine({ strict: true });
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: { civilianCount: 0, releaseIntervalSeconds: 5, civilianSpeed: 1.6, arriveRadius: 1, driftDistance: 8, driftGraceSeconds: 5 },
  });
  const officials = new OfficialService(queue, progress);
  const selection = new BallotSelection(officials);
  const completion = new Act1Completion(officials, progress, { confirmationSeconds: 2, messageSeconds: 10 });
  const entry = new Act2Entry(progress, completion);
  let started = 0;
  entry.events.on('started', () => started++);
  const tick = (s: number) => {
    for (let i = 0; i < Math.round(s / 0.05); i++) completion.update(0.05);
  };
  /** A full Act 1 on the real services, ending with the completion card on screen. */
  const playAct1 = () => {
    for (const p of ['arrival', 'tutorial', 'queue'] as const) progress.transitionToPhase(p);
    queue.joinPlayer();
    const front = queue.slotPose(0);
    queue.update(0.1, front.x, front.z);
    officials.accreditPlayer();
    officials.collectBallot();
    selection.open();
    selection.select(selection.parties[0]!.id);
    selection.confirm();
    officials.depositBallot();
    tick(2.5);
  };
  /** What Game's reset does for these services. */
  const reset = () => {
    progress.reset();
    officials.reset();
    selection.reset();
  };
  return { progress, completion, entry, tick, playAct1, reset, started: () => started };
}

describe('Act2Entry', () => {
  it('waits while the completion card is on screen, then starts Act 2 exactly once', () => {
    const r = rig();
    r.playAct1();
    expect(r.completion.isMessageVisible).toBe(true);
    expect(r.entry.canStart).toBe(false);
    expect(r.entry.tryStart()).toBe(false);
    expect(r.progress.act).toBe('act1_vote');
    r.completion.dismissMessage();
    expect(r.progress.state).toEqual({ act: 'act2_polling', phase: 'observe_polling' });
    expect(r.started()).toBe(1);
    expect(r.entry.tryStart()).toBe(false); // already in Act 2
    r.tick(30);
    expect(r.started()).toBe(1);
  });

  it('never starts Act 2 before Act 1 is complete', () => {
    const r = rig();
    for (const p of ['arrival', 'tutorial', 'queue'] as const) r.progress.transitionToPhase(p);
    expect(r.entry.tryStart()).toBe(false);
    expect(r.progress.act).toBe('act1_vote');
  });

  it('is reset-safe: a reset from Act 2 replays from setup, and the next run enters Act 2 again', () => {
    const r = rig();
    r.playAct1();
    r.completion.dismissMessage();
    r.progress.transitionToPhase('pressure_building');
    r.reset();
    expect(r.progress.state).toEqual({ act: 'act1_vote', phase: 'setup' });
    expect(r.completion.status).toBe('idle');
    expect(r.entry.canStart).toBe(false);
    r.playAct1();
    r.tick(11); // let the card time out this time
    expect(r.progress.state).toEqual({ act: 'act2_polling', phase: 'observe_polling' });
    expect(r.started()).toBe(2);
  });

  it('keeps no listeners after dispose', () => {
    const r = rig();
    r.entry.dispose();
    r.playAct1();
    r.completion.dismissMessage();
    expect(r.progress.act).toBe('act1_vote');
  });
});
