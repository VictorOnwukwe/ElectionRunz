import { describe, expect, it } from 'vitest';
import { PLAYER_OCCUPANT_ID, VoterQueue } from './VoterQueue';

describe('VoterQueue', () => {
  it('rejects an invalid capacity', () => {
    expect(() => new VoterQueue(0)).toThrow();
    expect(() => new VoterQueue(1.5)).toThrow();
  });

  it('starts empty with no front or back', () => {
    const q = new VoterQueue(3);
    expect(q.isEmpty).toBe(true);
    expect(q.frontId).toBeNull();
    expect(q.backId).toBeNull();
    expect(q.idAt(0)).toBeNull();
    expect(q.releaseFront()).toBeNull();
  });

  it('enqueues at the back and reports slot indices, front first', () => {
    const q = new VoterQueue(3);
    expect(q.enqueue('a')).toEqual({ ok: true, slotIndex: 0 });
    expect(q.enqueue('b')).toEqual({ ok: true, slotIndex: 1 });
    expect(q.frontId).toBe('a');
    expect(q.backId).toBe('b');
    expect(q.snapshot()).toEqual(['a', 'b']);
  });

  it('never adds the same occupant twice', () => {
    const q = new VoterQueue(3);
    q.enqueue(PLAYER_OCCUPANT_ID);
    expect(q.enqueue(PLAYER_OCCUPANT_ID)).toEqual({ ok: false, reason: 'already_queued' });
    expect(q.length).toBe(1);
  });

  it('refuses when full and leaves the line untouched', () => {
    const q = new VoterQueue(2);
    q.enqueue('a');
    q.enqueue('b');
    expect(q.isFull).toBe(true);
    expect(q.enqueue('c')).toEqual({ ok: false, reason: 'full' });
    expect(q.snapshot()).toEqual(['a', 'b']);
  });

  it('releaseFront removes the front and everyone behind moves up', () => {
    const q = new VoterQueue(4);
    q.seed(['a', 'b', 'c']);
    expect(q.releaseFront()).toBe('a');
    expect(q.snapshot()).toEqual(['b', 'c']);
    expect(q.indexOf('c')).toBe(1);
  });

  it('remove closes the gap and reports the old slot; unknown ids return -1', () => {
    const q = new VoterQueue(4);
    q.seed(['a', 'b', 'c']);
    expect(q.remove('b')).toBe(1);
    expect(q.snapshot()).toEqual(['a', 'c']);
    expect(q.remove('zzz')).toBe(-1);
  });

  it('seed replaces the line, and rejects overflow and duplicates', () => {
    const q = new VoterQueue(2);
    q.seed(['a']);
    q.seed(['x', 'y']);
    expect(q.snapshot()).toEqual(['x', 'y']);
    expect(() => q.seed(['a', 'b', 'c'])).toThrow();
    expect(() => q.seed(['a', 'a'])).toThrow();
    expect(q.snapshot()).toEqual(['x', 'y']);
  });

  it('snapshot is a copy: mutating it does not change the line', () => {
    const q = new VoterQueue(2);
    q.seed(['a']);
    (q.snapshot() as string[]).push('hack');
    expect(q.snapshot()).toEqual(['a']);
  });
});
