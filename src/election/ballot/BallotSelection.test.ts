import { describe, expect, it } from 'vitest';
import { config } from '../../core/config';
import { ActStateMachine } from '../ActStateMachine';
import { OfficialService } from '../officials/OfficialService';
import { QueueSystem } from '../queue/QueueSystem';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../../world/markers';
import { BallotSelection } from './BallotSelection';

function rig(withBallot = true) {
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
  queue.joinPlayer();
  const front = queue.slotPose(0);
  queue.update(0.1, front.x, front.z);
  if (withBallot) {
    officials.accreditPlayer();
    officials.collectBallot();
  }
  const selection = new BallotSelection(officials);
  return { progress, officials, selection };
}

const ids = config.ballot.parties.map((p) => p.id);

describe('BallotSelection', () => {
  it('cannot open without a ballot', () => {
    const { selection } = rig(false);
    expect(selection.canOpen).toBe(false);
    expect(selection.open()).toEqual({ ok: false, reason: 'not_eligible' });
    expect(selection.status).toBe('idle');
  });

  it('opens with nothing pre-selected, and does not open twice', () => {
    const { selection } = rig();
    expect(selection.open().ok).toBe(true);
    expect(selection.markedId).toBeNull();
    expect(selection.isControlLocked).toBe(true);
    expect(selection.open()).toEqual({ ok: false, reason: 'already_open' });
  });

  it.each(ids)('lets the player select and confirm option %s', (id) => {
    const { selection } = rig();
    selection.open();
    expect(selection.select(id)).toBe(true);
    expect(selection.markedId).toBe(id);
    expect(selection.confirm()).toBe(true);
    expect(selection.status).toBe('confirmed');
    expect(selection.isLocked).toBe(true);
    expect(selection.hasLockedChoice).toBe(true);
    expect(selection.markedId).toBeNull(); // the mark is no longer readable after confirming
    expect(selection.isControlLocked).toBe(false);
  });

  it('changing the mark replaces it; exactly one option is marked', () => {
    const { selection } = rig();
    selection.open();
    selection.select(ids[0]!);
    selection.select(ids[2]!);
    expect(selection.markedId).toBe(ids[2]);
  });

  it('ignores unknown ids and select before open', () => {
    const { selection } = rig();
    expect(selection.select(ids[0]!)).toBe(false);
    selection.open();
    expect(selection.select('not_a_party')).toBe(false);
    expect(selection.markedId).toBeNull();
  });

  it('refuses to confirm without a mark', () => {
    const { selection } = rig();
    selection.open();
    expect(selection.confirm()).toBe(false);
    expect(selection.status).toBe('open');
  });

  it('cancel before confirming erases the mark and allows a fresh start', () => {
    const { selection } = rig();
    selection.open();
    selection.select(ids[1]!);
    expect(selection.cancel()).toBe(true);
    expect(selection.status).toBe('idle');
    expect(selection.hasLockedChoice).toBe(false);
    selection.open();
    expect(selection.markedId).toBeNull();
  });

  it('locks after confirmation: no reopen, no change, no cancel', () => {
    const { selection } = rig();
    selection.open();
    selection.select(ids[0]!);
    selection.confirm();
    expect(selection.canOpen).toBe(false);
    expect(selection.open()).toEqual({ ok: false, reason: 'already_confirmed' });
    expect(selection.select(ids[1]!)).toBe(false);
    expect(selection.cancel()).toBe(false);
    expect(selection.status).toBe('confirmed');
  });

  it('does not change whether the player holds, or has deposited, the ballot', () => {
    const { selection, officials } = rig();
    selection.open();
    selection.select(ids[0]!);
    selection.confirm();
    expect(officials.hasBallot).toBe(true);
    expect(officials.hasVoted).toBe(false);
  });

  it('emits no party information in any event', () => {
    const { selection } = rig();
    const payloads: unknown[] = [];
    for (const name of ['opened', 'cancelled', 'confirmed', 'changed'] as const) {
      selection.events.on(name, (p) => payloads.push(p));
    }
    selection.open();
    selection.select(ids[3]!);
    selection.confirm();
    expect(payloads.length).toBeGreaterThan(0);
    for (const p of payloads) expect(p).toEqual({});
    expect(JSON.stringify(payloads)).not.toContain(ids[3]!);
  });

  it('resets everything with the run, including a locked choice and an open card', () => {
    const a = rig();
    a.selection.open();
    a.selection.select(ids[0]!);
    a.selection.confirm();
    a.officials.reset();
    expect(a.selection.status).toBe('idle');
    expect(a.selection.hasLockedChoice).toBe(false);

    const b = rig();
    b.selection.open();
    b.selection.select(ids[0]!);
    b.officials.reset();
    expect(b.selection.status).toBe('idle');
    expect(b.selection.markedId).toBeNull();
  });

  it('closes unmarked if the player stops being eligible while open', () => {
    const { selection, officials } = rig();
    selection.open();
    selection.select(ids[0]!);
    officials.recordVoteCast();
    expect(selection.status).toBe('idle');
    expect(selection.markedId).toBeNull();
  });

  it('keeps no listeners after dispose', () => {
    const { selection, officials } = rig();
    const before = officials.events.listenerCount('reset');
    selection.dispose();
    expect(officials.events.listenerCount('reset')).toBe(before - 1);
  });
});

describe('ballot secrecy across the handoff to later acts', () => {
  it('no event from the officials or the ballot ever carries the choice', () => {
    const { officials, selection } = rig();
    const payloads: unknown[] = [];
    for (const k of ['accredited', 'ballotCollected', 'ballotMarked', 'voteCast', 'changed'] as const) {
      officials.events.on(k, (p) => payloads.push(p));
    }
    for (const k of ['opened', 'confirmed', 'cancelled', 'changed'] as const) selection.events.on(k, (p) => payloads.push(p));
    selection.open();
    selection.select(ids[2]!);
    selection.confirm();
    officials.depositBallot();
    expect(payloads.length).toBeGreaterThan(3);
    for (const p of payloads) {
      // ballotCollected carries the printed ballot (all options, none marked): allowed. Nothing may name the mark.
      expect(JSON.stringify(p)).not.toMatch(new RegExp(`"(partyId|selectedPartyId)":"`));
    }
  });

  it('after the deposit the choice is not kept anywhere the game can read it back', () => {
    const { officials, selection } = rig();
    selection.open();
    selection.select(ids[1]!);
    selection.confirm();
    expect(officials.ballot?.selectedPartyId).toBe(ids[1]); // only while the marked paper is in hand
    officials.depositBallot();
    expect(officials.ballot?.selectedPartyId).toBeNull();
    expect(selection.markedId).toBeNull();
    expect(selection.hasLockedChoice).toBe(true);
    // The ballot selection's own fields hold no party id at all.
    const own = Object.entries(selection).filter(([k]) => k !== 'officials' && k !== 'events');
    expect(JSON.stringify(own)).not.toContain(ids[1]!);
  });
});
