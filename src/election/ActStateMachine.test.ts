import { afterEach, describe, expect, it, vi } from 'vitest';
import { ACT1_PHASES, ACT_IDS, type Act1Phase } from './acts';
import { ActStateMachine, InvalidTransitionError } from './ActStateMachine';

const strict = () => new ActStateMachine({ strict: true });
const lenient = () => new ActStateMachine({ strict: false });

/** Advance a machine through Act 1 up to (and including) `phase`. */
function advanceTo(m: ActStateMachine, phase: Act1Phase): void {
  const target = ACT1_PHASES.indexOf(phase);
  while (ACT1_PHASES.indexOf(m.phase!) < target) m.advancePhase();
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('initial state', () => {
  it('starts at act1_vote / setup', () => {
    const m = strict();
    expect(m.act).toBe('act1_vote');
    expect(m.phase).toBe('setup');
    expect(m.is('act1_vote')).toBe(true);
    expect(m.is('act1_vote', 'setup')).toBe(true);
    expect(m.is('act1_vote', 'queue')).toBe(false);
    expect(m.is('act2_polling')).toBe(false);
  });

  it('defines the seven acts and nine Act 1 phases from the plan', () => {
    expect(ACT_IDS).toEqual([
      'act1_vote',
      'act2_polling',
      'act3_count',
      'act4_follow',
      'act5_collation',
      'act6_higher_collation',
      'act7_declaration',
    ]);
    expect(ACT1_PHASES).toEqual([
      'setup',
      'arrival',
      'tutorial',
      'queue',
      'accreditation',
      'ballot_received',
      'voting',
      'ballot_cast',
      'complete',
    ]);
  });
});

describe('valid phase transitions', () => {
  it('walks the whole of Act 1 in order', () => {
    const m = strict();
    const seen: Act1Phase[] = [m.phase!];
    for (let i = 1; i < ACT1_PHASES.length; i++) {
      expect(m.advancePhase()).toBe(true);
      seen.push(m.phase!);
    }
    expect(seen).toEqual([...ACT1_PHASES]);
    expect(m.phase).toBe('complete');
  });

  it('transitionToPhase accepts the next phase', () => {
    const m = strict();
    expect(m.canTransitionToPhase('arrival')).toBe(true);
    expect(m.transitionToPhase('arrival')).toBe(true);
    expect(m.phase).toBe('arrival');
  });
});

describe('invalid phase transitions', () => {
  it.each(ACT1_PHASES.flatMap((from) => ACT1_PHASES.map((to) => [from, to] as const)))(
    '%s -> %s matches the allowed-transition table',
    (from, to) => {
      const m = strict();
      advanceTo(m, from);
      const allowed = ACT1_PHASES.indexOf(to) === ACT1_PHASES.indexOf(from) + 1;
      expect(m.canTransitionToPhase(to)).toBe(allowed);
      if (allowed) {
        expect(m.transitionToPhase(to)).toBe(true);
        expect(m.phase).toBe(to);
      } else {
        expect(() => m.transitionToPhase(to)).toThrow(InvalidTransitionError);
        expect(m.phase).toBe(from); // unchanged
      }
    },
  );

  it('cannot skip phases (e.g. setup -> voting) or vote before receiving a ballot', () => {
    const m = strict();
    expect(() => m.transitionToPhase('voting')).toThrow(InvalidTransitionError);
    advanceTo(m, 'accreditation');
    expect(() => m.transitionToPhase('voting')).toThrow(InvalidTransitionError);
  });

  it('cannot advance past the final phase of Act 1', () => {
    const m = strict();
    advanceTo(m, 'complete');
    expect(() => m.advancePhase()).toThrow(InvalidTransitionError);
    expect(m.phase).toBe('complete');
  });

  it('carries the from-state and request in the error', () => {
    const m = strict();
    try {
      m.transitionToPhase('voting');
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(InvalidTransitionError);
      expect((e as InvalidTransitionError).from).toEqual({ act: 'act1_vote', phase: 'setup' });
      expect((e as Error).message).toContain('act1_vote/setup');
    }
  });
});

describe('non-strict mode (production)', () => {
  it('ignores an invalid transition, warns, and returns false', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = lenient();
    expect(m.transitionToPhase('voting')).toBe(false);
    expect(m.phase).toBe('setup');
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('emits no events for a rejected transition', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const m = lenient();
    const onPhase = vi.fn();
    m.events.on('phaseChanged', onPhase);
    m.transitionToPhase('voting');
    expect(onPhase).not.toHaveBeenCalled();
  });
});

describe('act transitions', () => {
  it('cannot leave Act 1 before it is complete', () => {
    const m = strict();
    expect(m.canTransitionToAct('act2_polling')).toBe(false);
    expect(() => m.transitionToAct('act2_polling')).toThrow(InvalidTransitionError);
    advanceTo(m, 'ballot_cast');
    expect(m.canTransitionToAct('act2_polling')).toBe(false);
    expect(() => m.advanceAct()).toThrow(InvalidTransitionError);
    expect(m.act).toBe('act1_vote');
  });

  it('moves to Act 2 once Act 1 is complete, with no phase yet', () => {
    const m = strict();
    advanceTo(m, 'complete');
    expect(m.canTransitionToAct('act2_polling')).toBe(true);
    expect(m.advanceAct()).toBe(true);
    expect(m.act).toBe('act2_polling');
    expect(m.phase).toBeNull();
  });

  it('cannot skip acts', () => {
    const m = strict();
    advanceTo(m, 'complete');
    expect(m.canTransitionToAct('act3_count')).toBe(false);
    expect(() => m.transitionToAct('act3_count')).toThrow(InvalidTransitionError);
  });

  it('rejects phase transitions once Act 1 has been left', () => {
    const m = strict();
    advanceTo(m, 'complete');
    m.advanceAct();
    expect(m.canTransitionToPhase('setup')).toBe(false);
    expect(() => m.advancePhase()).toThrow(InvalidTransitionError);
  });

  it('cannot go back to Act 1', () => {
    const m = strict();
    advanceTo(m, 'complete');
    m.advanceAct();
    expect(() => m.transitionToAct('act1_vote')).toThrow(InvalidTransitionError);
  });
});

describe('events', () => {
  it('emits phaseChanged with act, from and to', () => {
    const m = strict();
    const onPhase = vi.fn();
    m.events.on('phaseChanged', onPhase);
    m.advancePhase();
    m.advancePhase();
    expect(onPhase.mock.calls.map((c) => c[0])).toEqual([
      { act: 'act1_vote', from: 'setup', to: 'arrival' },
      { act: 'act1_vote', from: 'arrival', to: 'tutorial' },
    ]);
  });

  it('emits actChanged when moving to the next act', () => {
    const m = strict();
    const onAct = vi.fn();
    m.events.on('actChanged', onAct);
    advanceTo(m, 'complete');
    expect(onAct).not.toHaveBeenCalled();
    m.advanceAct();
    expect(onAct).toHaveBeenCalledWith({ from: 'act1_vote', to: 'act2_polling', phase: null });
  });

  it('listeners see the already-updated state', () => {
    const m = strict();
    let seen: Act1Phase | null = null;
    m.events.on('phaseChanged', () => (seen = m.phase));
    m.advancePhase();
    expect(seen).toBe('arrival');
  });

  it('unsubscribe stops delivery and does not leak listeners', () => {
    const m = strict();
    const fn = vi.fn();
    const off = m.events.on('phaseChanged', fn);
    expect(m.events.listenerCount('phaseChanged')).toBe(1);
    off();
    expect(m.events.listenerCount('phaseChanged')).toBe(0);
    m.advancePhase();
    expect(fn).not.toHaveBeenCalled();
  });

  it('a throwing listener does not block others or corrupt state', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const m = strict();
    const after = vi.fn();
    m.events.on('phaseChanged', () => {
      throw new Error('boom');
    });
    m.events.on('phaseChanged', after);
    expect(m.advancePhase()).toBe(true);
    expect(after).toHaveBeenCalledTimes(1);
    expect(m.phase).toBe('arrival');
    // machine still usable afterwards
    expect(m.advancePhase()).toBe(true);
  });

  it('delivers events in order when a listener triggers another transition', () => {
    const m = strict();
    const log: string[] = [];
    // First subscriber advances again when it sees setup -> arrival.
    m.events.on('phaseChanged', (e) => {
      log.push(`A:${e.to}`);
      if (e.to === 'arrival') m.advancePhase();
    });
    m.events.on('phaseChanged', (e) => log.push(`B:${e.to}`));
    m.advancePhase();
    // Without queuing B would see "tutorial" before "arrival".
    expect(log).toEqual(['A:arrival', 'B:arrival', 'A:tutorial', 'B:tutorial']);
    expect(m.phase).toBe('tutorial');
  });
});

describe('reset', () => {
  it('returns to act1_vote / setup from mid-Act 1', () => {
    const m = strict();
    advanceTo(m, 'voting');
    m.reset();
    expect(m.state).toEqual({ act: 'act1_vote', phase: 'setup' });
  });

  it('returns to act1_vote / setup from a later act', () => {
    const m = strict();
    advanceTo(m, 'complete');
    m.advanceAct();
    m.reset();
    expect(m.state).toEqual({ act: 'act1_vote', phase: 'setup' });
  });

  it('emits a single reset event with before/after, and no phase/act events', () => {
    const m = strict();
    advanceTo(m, 'queue');
    const onReset = vi.fn();
    const onPhase = vi.fn();
    const onAct = vi.fn();
    m.events.on('reset', onReset);
    m.events.on('phaseChanged', onPhase);
    m.events.on('actChanged', onAct);
    m.reset();
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(onReset).toHaveBeenCalledWith({
      from: { act: 'act1_vote', phase: 'queue' },
      to: { act: 'act1_vote', phase: 'setup' },
    });
    expect(onPhase).not.toHaveBeenCalled();
    expect(onAct).not.toHaveBeenCalled();
  });

  it('keeps listeners, and the full flow works again after repeated resets', () => {
    const m = strict();
    const onPhase = vi.fn();
    m.events.on('phaseChanged', onPhase);
    for (let run = 0; run < 5; run++) {
      advanceTo(m, 'complete');
      m.advanceAct();
      m.reset();
    }
    expect(onPhase).toHaveBeenCalledTimes(5 * (ACT1_PHASES.length - 1));
    expect(m.events.listenerCount('phaseChanged')).toBe(1);
    expect(m.state).toEqual({ act: 'act1_vote', phase: 'setup' });
  });
});

describe('dispose', () => {
  it('removes all listeners', () => {
    const m = strict();
    m.events.on('phaseChanged', () => {});
    m.events.on('reset', () => {});
    m.dispose();
    expect(m.events.listenerCount('phaseChanged')).toBe(0);
    expect(m.events.listenerCount('reset')).toBe(0);
  });
});

describe('act handoff and restore (table-driven)', () => {
  it('Act 2 starts from Act 1 complete, with no phase until Act 2 defines some', () => {
    const m = strict();
    advanceTo(m, 'complete');
    expect(m.canTransitionToAct('act2_polling')).toBe(true);
    expect(m.advanceAct()).toBe(true);
    expect(m.state).toEqual({ act: 'act2_polling', phase: null });
    expect(m.is('act2_polling')).toBe(true);
    // Act 1's phases mean nothing in Act 2, and Act 2 cannot be left until it has a final phase.
    expect(m.canTransitionToPhase('queue')).toBe(false);
    expect(m.canTransitionToAct('act3_count')).toBe(false);
  });

  it('an act cannot be left before its final phase', () => {
    const m = lenient();
    advanceTo(m, 'ballot_cast');
    expect(m.advanceAct()).toBe(false);
    expect(m.act).toBe('act1_vote');
  });

  it('restore() resumes into a saved act and phase and says what changed', () => {
    const m = lenient();
    const onAct = vi.fn();
    const onPhase = vi.fn();
    m.events.on('actChanged', onAct);
    m.events.on('phaseChanged', onPhase);
    m.restore({ act: 'act1_vote', phase: 'complete' });
    expect(onAct).not.toHaveBeenCalled();
    expect(onPhase).toHaveBeenCalledWith({ act: 'act1_vote', from: 'setup', to: 'complete' });
    m.restore({ act: 'act2_polling', phase: null });
    expect(onAct).toHaveBeenCalledWith({ from: 'act1_vote', to: 'act2_polling', phase: null });
    expect(onPhase).toHaveBeenCalledTimes(1); // Act 2 has no phase yet
  });

  it('restore() refuses a phase that does not belong to the act', () => {
    const m = lenient();
    // @ts-expect-error: not a phase of Act 2
    m.restore({ act: 'act2_polling', phase: 'queue' });
    expect(m.state).toEqual({ act: 'act1_vote', phase: 'setup' });
  });

  it('reset works from any act', () => {
    const m = lenient();
    advanceTo(m, 'complete');
    m.advanceAct();
    m.reset();
    expect(m.state).toEqual({ act: 'act1_vote', phase: 'setup' });
  });
});
