import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActStateMachine } from '../ActStateMachine';
import { TutorialProgression } from './TutorialProgression';
import {
  TUTORIAL_INTERACTION_ID,
  TUTORIAL_STEPS,
  TUTORIAL_STEP_IDS,
  type TutorialSignals,
} from './tutorialSteps';

const thresholds = { moveDistance: 4, lookRadians: 0.7, hintDelaySeconds: 10 };

function setup(opts: { startAt?: 'setup' | 'arrival' | 'tutorial' | 'queue' } = {}) {
  const machine = new ActStateMachine({ strict: true });
  const signals: TutorialSignals = { travelled: 0, looked: 0, inArrivalZone: false, queued: false };
  const onSkipJoinQueue = vi.fn(() => {
    signals.queued = true;
  });

  const goTo = (phase: 'arrival' | 'tutorial' | 'queue') => {
    const order = ['arrival', 'tutorial', 'queue'] as const;
    for (const p of order) {
      machine.advancePhase();
      if (p === phase) break;
    }
  };
  if (opts.startAt && opts.startAt !== 'setup') goTo(opts.startAt);

  const tutorial = new TutorialProgression({
    machine,
    signals: () => signals,
    thresholds,
    onSkipJoinQueue,
  });
  return { machine, signals, tutorial, onSkipJoinQueue, goTo };
}

/** Run frames until the tutorial reaches `id` or we give up. Each update finishes at most one step. */
function stepTo(t: TutorialProgression, id: string, signals: TutorialSignals): void {
  for (let i = 0; i < 12 && t.activeStepId !== id; i++) {
    signals.travelled += 100;
    signals.looked += 100;
    signals.inArrivalZone = true;
    t.notifyInteraction(TUTORIAL_INTERACTION_ID);
    t.update(0.016);
  }
  signals.inArrivalZone = false;
  expect(t.activeStepId).toBe(id);
}

afterEach(() => vi.restoreAllMocks());

describe('definition', () => {
  it('has the five required steps in order, each with a prompt, hint, phase and condition', () => {
    expect(TUTORIAL_STEP_IDS).toEqual(['movement', 'look', 'approach', 'interact', 'joinQueue']);
    for (const s of TUTORIAL_STEPS) {
      expect(s.promptKey).toMatch(/^tutorial\.step\./);
      expect(s.hintKey).toMatch(/^tutorial\.step\./);
      expect(['arrival', 'tutorial']).toContain(s.phase);
      expect(typeof s.isComplete).toBe('function');
    }
    // Phases never go backwards through the list.
    const phases = TUTORIAL_STEPS.map((s) => s.phase);
    expect(phases).toEqual(['arrival', 'arrival', 'arrival', 'tutorial', 'tutorial']);
  });
});

describe('entry', () => {
  it('is inactive during setup and starts at movement when Act 1 reaches arrival', () => {
    const { tutorial, machine } = setup();
    expect(tutorial.isActive).toBe(false);
    expect(tutorial.snapshot().state).toBe('inactive');

    machine.advancePhase(); // setup -> arrival
    expect(tutorial.activeStepId).toBe('movement');
    expect(tutorial.snapshot()).toMatchObject({ state: 'active', stepIndex: 0, stepCount: 5 });
  });

  it('does nothing in setup even if signals look complete', () => {
    const { tutorial, signals } = setup();
    signals.travelled = 999;
    tutorial.update(1);
    expect(tutorial.isActive).toBe(false);
  });

  it('starts correctly when constructed mid-Act (resume): arrival, tutorial, or queue', () => {
    expect(setup({ startAt: 'arrival' }).tutorial.activeStepId).toBe('movement');

    const mid = setup({ startAt: 'tutorial' });
    expect(mid.tutorial.activeStepId).toBe('interact');
    expect(mid.tutorial.snapshot().statuses).toEqual(['skipped', 'skipped', 'skipped', 'active', 'pending']);

    expect(setup({ startAt: 'queue' }).tutorial.isCompleted).toBe(true);
  });
});

describe('completion conditions', () => {
  it('movement needs real distance walked, not time', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    for (let i = 0; i < 100; i++) tutorial.update(1); // 100 s of idling
    expect(tutorial.activeStepId).toBe('movement');

    signals.travelled = 3.9;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('movement');
    signals.travelled = 4;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('look');
  });

  it('look needs measurable camera rotation, measured from when the step started', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    signals.looked = 5; // the player fiddled with the camera before the step existed
    signals.travelled = 4;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('look');

    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('look'); // earlier looking does not count

    signals.looked = 5.69;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('look');
    signals.looked = 5.7;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('approach');
  });

  it('approach needs the arrival zone; entering it early is not forgotten, but cannot skip ahead', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    signals.inArrivalZone = true; // sprinted in during step 1
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('movement'); // not skipped

    signals.travelled = 4;
    tutorial.update(0.016);
    signals.looked = 1;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('approach');
    tutorial.update(0.016); // already standing in the zone
    expect(tutorial.activeStepId).toBe('interact');
  });

  it('reaching the zone moves Act 1 from arrival to tutorial', () => {
    const { tutorial, machine, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'approach', signals);
    expect(machine.phase).toBe('arrival');
    signals.inArrivalZone = true;
    tutorial.update(0.016);
    expect(machine.phase).toBe('tutorial');
    expect(tutorial.activeStepId).toBe('interact');
  });

  it('interact needs the notice-board interaction made during that step', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    tutorial.notifyInteraction(TUTORIAL_INTERACTION_ID); // too early: ignored
    stepTo(tutorial, 'interact', signals);
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('interact');

    tutorial.notifyInteraction('something_else');
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('interact');

    tutorial.notifyInteraction(TUTORIAL_INTERACTION_ID);
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('joinQueue');
  });

  it('an interaction made before the step began does not carry over', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'approach', signals);
    tutorial.notifyInteraction(TUTORIAL_INTERACTION_ID); // during approach
    signals.inArrivalZone = true;
    tutorial.update(0.016); // -> interact, interactions cleared
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('interact');
  });

  it('join queue completes only when the queue system confirms membership, then Act 1 moves to queue', () => {
    const { tutorial, machine, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'joinQueue', signals);
    for (let i = 0; i < 50; i++) tutorial.update(1);
    expect(tutorial.activeStepId).toBe('joinQueue');
    expect(machine.phase).toBe('tutorial');

    signals.queued = true;
    tutorial.update(0.016);
    expect(tutorial.isCompleted).toBe(true);
    expect(tutorial.activeStepId).toBeNull();
    expect(machine.phase).toBe('queue');
    expect(tutorial.snapshot().statuses).toEqual(Array(5).fill('completed'));
  });
});

describe('failure prevention', () => {
  it('finishes at most one step per update even when every condition is already true', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    signals.travelled = 100;
    signals.inArrivalZone = true;
    signals.queued = true;
    tutorial.update(0.016);
    expect(tutorial.snapshot().statuses).toEqual(['completed', 'active', 'pending', 'pending', 'pending']);
    tutorial.update(0.016); // look needs fresh rotation: nothing
    expect(tutorial.activeStepId).toBe('look');
    signals.looked = 1;
    tutorial.update(0.016);
    expect(tutorial.snapshot().statuses).toEqual(['completed', 'completed', 'active', 'pending', 'pending']);
  });

  it('joining the queue before the tutorial catches up neither skips steps nor sticks', () => {
    const { tutorial, signals } = setup({ startAt: 'arrival' });
    signals.queued = true; // e.g. console, or a future system, joined early
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('movement'); // no skipping

    stepTo(tutorial, 'joinQueue', signals);
    tutorial.update(0.016); // membership already true: completes straight away
    expect(tutorial.isCompleted).toBe(true);
  });

  it('a listener that skips during a completion event cannot double-advance or desync', () => {
    const { tutorial, machine } = setup({ startAt: 'arrival' });
    const order: string[] = [];
    tutorial.events.on('stepCompleted', (e) => {
      order.push(`done:${e.id}`);
      if (e.id === 'movement') tutorial.skipCurrentStep(); // re-entrant
    });
    tutorial.events.on('stepStarted', (e) => order.push(`start:${e.id}`));

    tutorial.skipCurrentStep();
    // movement skipped, look started; the listener then skipped look, approach started.
    expect(tutorial.activeStepId).toBe('approach');
    expect(tutorial.snapshot().statuses).toEqual(['skipped', 'skipped', 'active', 'pending', 'pending']);
    expect(machine.phase).toBe('arrival');
    // Events arrive in the order things happened.
    expect(order).toEqual(['done:movement', 'start:look', 'done:look', 'start:approach']);
  });

  it('a throwing listener does not break the tutorial', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { tutorial } = setup({ startAt: 'arrival' });
    tutorial.events.on('stepStarted', () => {
      throw new Error('boom');
    });
    expect(() => tutorial.skipCurrentStep()).not.toThrow();
    expect(tutorial.activeStepId).toBe('look');
  });

  it('time only reveals the hint, once per step, and a new step hides it again', () => {
    const { tutorial } = setup({ startAt: 'arrival' });
    const onHint = vi.fn();
    tutorial.events.on('hintShown', onHint);

    tutorial.update(9.9);
    expect(tutorial.snapshot().hintVisible).toBe(false);
    tutorial.update(0.2);
    expect(tutorial.snapshot().hintVisible).toBe(true);
    tutorial.update(5);
    expect(onHint).toHaveBeenCalledTimes(1);
    expect(tutorial.activeStepId).toBe('movement'); // still not advanced

    tutorial.skipCurrentStep();
    expect(tutorial.snapshot().hintVisible).toBe(false);
    expect(tutorial.activeStepId).toBe('look');
  });
});

describe('skip (development)', () => {
  it('skips one step at a time and marks it skipped', () => {
    const { tutorial } = setup({ startAt: 'arrival' });
    expect(tutorial.skipCurrentStep()).toBe(true);
    expect(tutorial.activeStepId).toBe('look');
    expect(tutorial.stepStatus('movement')).toBe('skipped');
  });

  it('skipping the approach moves Act 1 to tutorial; skipping join moves it to queue with the player queued', () => {
    const { tutorial, machine, signals, onSkipJoinQueue } = setup({ startAt: 'arrival' });
    tutorial.skipCurrentStep();
    tutorial.skipCurrentStep();
    tutorial.skipCurrentStep(); // approach
    expect(machine.phase).toBe('tutorial');
    expect(tutorial.activeStepId).toBe('interact');

    tutorial.skipCurrentStep(); // interact
    expect(tutorial.activeStepId).toBe('joinQueue');
    expect(onSkipJoinQueue).not.toHaveBeenCalled();

    tutorial.skipCurrentStep(); // join
    expect(onSkipJoinQueue).toHaveBeenCalledTimes(1);
    expect(signals.queued).toBe(true);
    expect(machine.phase).toBe('queue');
    expect(tutorial.isCompleted).toBe(true);
  });

  it('does nothing when inactive or finished', () => {
    const idle = setup();
    expect(idle.tutorial.skipCurrentStep()).toBe(false);

    const { tutorial } = setup({ startAt: 'arrival' });
    for (let i = 0; i < 5; i++) tutorial.skipCurrentStep();
    expect(tutorial.isCompleted).toBe(true);
    expect(tutorial.skipCurrentStep()).toBe(false);
  });

  it('skipped steps leave no stale active step for the UI', () => {
    const { tutorial } = setup({ startAt: 'arrival' });
    const snaps: (string | null)[] = [];
    tutorial.events.on('changed', () => snaps.push(tutorial.snapshot().step?.id ?? null));
    tutorial.skipCurrentStep();
    tutorial.skipCurrentStep();
    expect(snaps.at(-1)).toBe('approach');
    expect(tutorial.snapshot().statuses.filter((s) => s === 'active')).toHaveLength(1);
  });
});

describe('staying in sync with the act state machine', () => {
  it('if something else advances Act 1, earlier steps are skipped and the tutorial follows', () => {
    const { tutorial, machine } = setup({ startAt: 'arrival' });
    machine.advancePhase(); // e.g. console: game.progress.advancePhase()
    expect(tutorial.activeStepId).toBe('interact');
    expect(tutorial.snapshot().statuses).toEqual(['skipped', 'skipped', 'skipped', 'active', 'pending']);
  });

  it('if something else moves Act 1 to the queue, the tutorial ends', () => {
    const { tutorial, machine } = setup({ startAt: 'tutorial' });
    machine.advancePhase();
    expect(tutorial.isCompleted).toBe(true);
    expect(tutorial.isActive).toBe(false);
  });

  it('completion fires exactly once', () => {
    const { tutorial, machine } = setup({ startAt: 'arrival' });
    const onDone = vi.fn();
    tutorial.events.on('completed', onDone);
    for (let i = 0; i < 5; i++) tutorial.skipCurrentStep();
    tutorial.update(1);
    expect(machine.phase).toBe('queue');
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('does not restart after completion', () => {
    const { tutorial } = setup({ startAt: 'arrival' });
    for (let i = 0; i < 5; i++) tutorial.skipCurrentStep();
    tutorial.update(1);
    expect(tutorial.isActive).toBe(false);
    expect(tutorial.snapshot().state).toBe('completed');
  });
});

describe('reset', () => {
  it('Act 1 reset clears the tutorial completely: nothing active, nothing remembered', () => {
    const { tutorial, machine, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'interact', signals);
    machine.reset();
    expect(tutorial.isActive).toBe(false);
    expect(tutorial.snapshot()).toMatchObject({
      state: 'inactive',
      stepIndex: -1,
      hintVisible: false,
    });
    expect(tutorial.snapshot().statuses).toEqual(Array(5).fill('pending'));
  });

  it('after a reset the tutorial restarts at movement and earlier progress does not count', () => {
    const { tutorial, machine, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'look', signals);
    machine.reset();
    // The world resets its counters, but even if they did not, baselines are retaken.
    machine.advancePhase();
    expect(tutorial.activeStepId).toBe('movement');
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('movement');
    signals.travelled += 4;
    tutorial.update(0.016);
    expect(tutorial.activeStepId).toBe('look');
  });

  it('reset during the tutorial phase, a finished tutorial, and after queue all recover', () => {
    for (const startAt of ['tutorial', 'queue'] as const) {
      const { tutorial, machine } = setup({ startAt });
      machine.reset();
      expect(tutorial.isCompleted).toBe(false);
      machine.advancePhase();
      expect(tutorial.activeStepId).toBe('movement');
      expect(machine.phase).toBe('arrival');
    }
  });

  it('restart() goes straight back to step 1 from anywhere', () => {
    const { tutorial, machine, signals } = setup({ startAt: 'arrival' });
    stepTo(tutorial, 'joinQueue', signals);
    expect(machine.phase).toBe('tutorial');

    tutorial.restart();
    expect(machine.phase).toBe('arrival');
    expect(tutorial.activeStepId).toBe('movement');
    expect(tutorial.snapshot().statuses).toEqual(['active', 'pending', 'pending', 'pending', 'pending']);

    for (let i = 0; i < 5; i++) tutorial.skipCurrentStep();
    tutorial.restart(); // also from completed
    expect(tutorial.activeStepId).toBe('movement');
    expect(tutorial.isCompleted).toBe(false);
  });

  it('repeated restarts neither leak listeners nor duplicate events', () => {
    const { tutorial, machine } = setup({ startAt: 'arrival' });
    const started = vi.fn();
    tutorial.events.on('stepStarted', started);
    for (let i = 0; i < 10; i++) tutorial.restart();
    expect(started).toHaveBeenCalledTimes(10); // exactly one start per restart
    expect(machine.events.listenerCount('phaseChanged')).toBe(1);
    expect(machine.events.listenerCount('reset')).toBe(1);
  });
});

describe('cleanup', () => {
  it('dispose removes every listener it added to the machine', () => {
    const machine = new ActStateMachine({ strict: true });
    const before = {
      p: machine.events.listenerCount('phaseChanged'),
      a: machine.events.listenerCount('actChanged'),
      r: machine.events.listenerCount('reset'),
    };
    const signals: TutorialSignals = { travelled: 0, looked: 0, inArrivalZone: false, queued: false };
    for (let i = 0; i < 5; i++) {
      const t = new TutorialProgression({ machine, signals: () => signals, thresholds });
      t.dispose();
    }
    expect(machine.events.listenerCount('phaseChanged')).toBe(before.p);
    expect(machine.events.listenerCount('actChanged')).toBe(before.a);
    expect(machine.events.listenerCount('reset')).toBe(before.r);
  });

  it('a disposed tutorial ignores the machine', () => {
    const { tutorial, machine } = setup();
    tutorial.dispose();
    machine.advancePhase();
    expect(tutorial.isActive).toBe(false);
  });
});
