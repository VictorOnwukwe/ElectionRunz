import { describe, expect, it } from 'vitest';
import { PlayerQueueMembership } from './PlayerQueueMembership';

describe('PlayerQueueMembership', () => {
  it('join is idempotent: joining twice does not double-join', () => {
    const q = new PlayerQueueMembership();
    expect(q.isPlayerQueued).toBe(false);
    expect(q.join()).toBe(true);
    expect(q.join()).toBe(false);
    expect(q.isPlayerQueued).toBe(true);
  });

  it('leave and reset clear membership', () => {
    const q = new PlayerQueueMembership();
    q.join();
    q.leave();
    expect(q.isPlayerQueued).toBe(false);
    q.join();
    q.reset();
    expect(q.isPlayerQueued).toBe(false);
  });
});
