import { TypedEmitter } from '../../core/TypedEmitter';
import type { ActStateMachine } from '../ActStateMachine';
import {
  TUTORIAL_STEPS,
  type StepContext,
  type TutorialSignals,
  type TutorialStepDefinition,
  type TutorialStepId,
  type TutorialThresholds,
} from './tutorialSteps';

export type StepStatus = 'pending' | 'active' | 'completed' | 'skipped';

export interface TutorialEvents {
  stepStarted: { readonly id: TutorialStepId; readonly index: number };
  stepCompleted: { readonly id: TutorialStepId; readonly index: number; readonly skipped: boolean };
  hintShown: { readonly id: TutorialStepId };
  /** The whole tutorial is done (Act 1 has moved on to the queue). */
  completed: Record<string, never>;
  /** Back to the very start. */
  reset: Record<string, never>;
  /** Anything a view needs to redraw changed. Views can listen to just this. */
  changed: Record<string, never>;
}

export interface TutorialSnapshot {
  readonly state: 'inactive' | 'active' | 'completed';
  readonly stepIndex: number;
  readonly stepCount: number;
  readonly step: Pick<TutorialStepDefinition, 'id' | 'promptKey' | 'hintKey'> | null;
  readonly hintVisible: boolean;
  readonly statuses: readonly StepStatus[];
}

export interface TutorialProgressionOptions {
  machine: ActStateMachine;
  /** Read at the moment each step starts and every update. */
  signals: () => Readonly<TutorialSignals>;
  thresholds: TutorialThresholds;
  /**
   * Debug skip of the final step must leave the player genuinely in the queue,
   * otherwise Act 1 would reach `queue` with nobody queued.
   */
  onSkipJoinQueue?: () => void;
}

const EMPTY_SIGNALS: TutorialSignals = { travelled: 0, looked: 0, inArrivalZone: false, queued: false };
const FIRST_TUTORIAL_PHASE_INDEX = TUTORIAL_STEPS.findIndex((s) => s.phase === 'tutorial');

/**
 * Explicit tutorial progression for Act 1.
 *
 * Rules it enforces:
 *  - steps run strictly in order; a step's conditions are only checked while it is active
 *  - progress is measured from the moment the step started, so earlier movement,
 *    looking or interaction can never complete a later step
 *  - at most one step finishes per update, and a step can only finish once
 *  - nothing advances because time passed (time only reveals the hint)
 *  - the act state machine stays the source of truth: if something else moves
 *    the act forward, or resets it, the tutorial follows rather than getting stuck
 */
export class TutorialProgression {
  readonly events = new TypedEmitter<TutorialEvents>();

  private readonly machine: ActStateMachine;
  private readonly readSignals: () => Readonly<TutorialSignals>;
  private readonly thresholds: TutorialThresholds;
  private readonly onSkipJoinQueue?: () => void;

  private statuses: StepStatus[] = TUTORIAL_STEPS.map(() => 'pending');
  /** Index of the active step, or -1 when none is active. */
  private index = -1;
  private done = false;
  private baseline: TutorialSignals = { ...EMPTY_SIGNALS };
  private readonly interactions = new Set<string>();
  private stepElapsed = 0;
  private hintVisible = false;
  /** True while this class is itself moving the act forward, so it ignores its own echo. */
  private advancing = false;

  private readonly ctx: { -readonly [K in keyof StepContext]: StepContext[K] };
  private readonly unsubscribe: (() => void)[] = [];
  private readonly eventQueue: (() => void)[] = [];
  private flushing = false;
  private batchDepth = 0;

  constructor(options: TutorialProgressionOptions) {
    this.machine = options.machine;
    this.readSignals = options.signals;
    this.thresholds = options.thresholds;
    this.onSkipJoinQueue = options.onSkipJoinQueue;
    this.ctx = {
      signals: EMPTY_SIGNALS,
      baseline: this.baseline,
      thresholds: this.thresholds,
      interactions: this.interactions,
    };

    this.unsubscribe.push(
      this.machine.events.on('phaseChanged', () => {
        if (!this.advancing) this.batch(() => this.reconcile());
      }),
      this.machine.events.on('actChanged', () => this.batch(() => this.reconcile())),
      this.machine.events.on('reset', () => this.batch(() => this.clear())),
    );

    // Start correctly even if Act 1 is already past setup (e.g. a resumed run).
    this.batch(() => this.reconcile());
  }

  // -------------------------------------------------------------- reading

  get isActive(): boolean {
    return this.index >= 0;
  }

  get isCompleted(): boolean {
    return this.done;
  }

  get activeStepId(): TutorialStepId | null {
    return this.index >= 0 ? TUTORIAL_STEPS[this.index].id : null;
  }

  stepStatus(id: TutorialStepId): StepStatus {
    return this.statuses[TUTORIAL_STEPS.findIndex((s) => s.id === id)];
  }

  snapshot(): TutorialSnapshot {
    const step = this.index >= 0 ? TUTORIAL_STEPS[this.index] : null;
    return {
      state: this.done ? 'completed' : step ? 'active' : 'inactive',
      stepIndex: this.index,
      stepCount: TUTORIAL_STEPS.length,
      step: step ? { id: step.id, promptKey: step.promptKey, hintKey: step.hintKey } : null,
      hintVisible: this.hintVisible,
      statuses: [...this.statuses],
    };
  }

  // -------------------------------------------------------------- driving

  /** Call once per frame. Finishes at most one step. */
  update(dt: number): void {
    this.batch(() => this.updateInner(dt));
  }

  private updateInner(dt: number): void {
    if (this.index < 0 || this.done) return;

    // Consistency guard: if the act is not where the active step expects, re-sync.
    const step = TUTORIAL_STEPS[this.index];
    if (!this.machine.is('act1_vote', step.phase)) {
      this.reconcile();
      return;
    }

    this.stepElapsed += dt;
    if (!this.hintVisible && this.stepElapsed >= this.thresholds.hintDelaySeconds) {
      this.hintVisible = true;
      this.enqueue(() => this.events.emit('hintShown', { id: step.id }));
      this.enqueue(() => this.events.emit('changed', {}));
    }

    this.ctx.signals = this.readSignals();
    if (step.isComplete(this.ctx)) this.finishStep(this.index, false);
  }

  /** Report that the player used an interaction point. Only counts for the active step. */
  notifyInteraction(id: string): void {
    if (this.index < 0 || this.done) return;
    this.interactions.add(id);
  }

  /** Development: finish the active step as if it had been completed. */
  skipCurrentStep(): boolean {
    return this.batch(() => {
      if (this.index < 0 || this.done) return false;
      const index = this.index;
      if (TUTORIAL_STEPS[index].id === 'joinQueue') this.onSkipJoinQueue?.();
      return this.finishStep(index, true);
    });
  }

  /**
   * Development: restart the tutorial from step 1 without replaying language,
   * customization or the opening. Resets Act 1, then re-enters `arrival`.
   */
  restart(): void {
    this.machine.reset(); // -> clear() via the reset event
    this.machine.advancePhase(); // setup -> arrival -> reconcile() starts step 1
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.eventQueue.length = 0;
    this.events.clear();
  }

  // ------------------------------------------------------------ internals

  private finishStep(index: number, skipped: boolean): boolean {
    // Double-advance guard: only the step that is active right now can finish, once.
    if (this.index !== index || this.done) return false;

    const step = TUTORIAL_STEPS[index];
    const next = TUTORIAL_STEPS[index + 1];

    // Moving the act forward comes first. If it is refused nothing has changed,
    // so the same step is simply tried again on the next update.
    if (!next || next.phase !== step.phase) {
      if (this.machine.is('act1_vote', step.phase)) {
        this.advancing = true;
        let moved: boolean;
        try {
          moved = this.machine.advancePhase();
        } finally {
          this.advancing = false;
        }
        if (!moved) return false;
      }
    }

    this.statuses[index] = skipped ? 'skipped' : 'completed';
    this.index = -1;
    this.enqueue(() => this.events.emit('stepCompleted', { id: step.id, index, skipped }));

    if (next) this.startStep(index + 1);
    else this.finishAll();
    this.enqueue(() => this.events.emit('changed', {}));
    return true;
  }

  private startStep(index: number): void {
    const step = TUTORIAL_STEPS[index];
    this.statuses[index] = 'active';
    this.index = index;
    this.baseline = { ...this.readSignals() };
    this.ctx.baseline = this.baseline;
    this.interactions.clear();
    this.stepElapsed = 0;
    this.hintVisible = false;
    this.enqueue(() => this.events.emit('stepStarted', { id: step.id, index }));
    this.enqueue(() => this.events.emit('changed', {}));
  }

  private finishAll(): void {
    this.statuses = this.statuses.map((s) => (s === 'completed' ? s : 'skipped'));
    this.index = -1;
    this.hintVisible = false;
    if (!this.done) {
      this.done = true;
      this.enqueue(() => this.events.emit('completed', {}));
    }
  }

  /** Back to the beginning: nothing active, nothing remembered. */
  private clear(): void {
    this.statuses = TUTORIAL_STEPS.map(() => 'pending');
    this.index = -1;
    this.done = false;
    this.interactions.clear();
    this.baseline = { ...EMPTY_SIGNALS };
    this.ctx.baseline = this.baseline;
    this.stepElapsed = 0;
    this.hintVisible = false;
    this.enqueue(() => this.events.emit('reset', {}));
    this.enqueue(() => this.events.emit('changed', {}));
  }

  /**
   * Make the tutorial agree with the act state machine. Safe to call at any
   * time and any number of times: it only ever moves the tutorial forward to
   * where the act already is. Steps that the act has moved past are marked
   * skipped, so the UI can never show a stale step.
   */
  private reconcile(): void {
    if (this.done) return;
    const state = this.machine.state;

    if (state.act !== 'act1_vote') {
      this.skipTo(TUTORIAL_STEPS.length);
      return;
    }

    switch (state.phase) {
      case 'setup':
        return;
      case 'arrival':
        if (this.index === -1 && this.statuses.every((s) => s === 'pending')) this.startStep(0);
        return;
      case 'tutorial':
        if (this.index < FIRST_TUTORIAL_PHASE_INDEX) this.skipTo(FIRST_TUTORIAL_PHASE_INDEX);
        return;
      default:
        // queue and every later phase: the tutorial is over.
        this.skipTo(TUTORIAL_STEPS.length);
    }
  }

  /** Marks every unfinished step before `target` as skipped, then starts `target` (or finishes). */
  private skipTo(target: number): void {
    const wasActive = this.index;
    for (let i = 0; i < Math.min(target, TUTORIAL_STEPS.length); i++) {
      if (this.statuses[i] === 'pending' || this.statuses[i] === 'active') {
        this.statuses[i] = 'skipped';
        const step = TUTORIAL_STEPS[i];
        this.enqueue(() => this.events.emit('stepCompleted', { id: step.id, index: i, skipped: true }));
      }
    }
    if (wasActive >= 0 && wasActive < target) this.index = -1;

    if (target >= TUTORIAL_STEPS.length) this.finishAll();
    else if (this.index === -1) this.startStep(target);
    this.enqueue(() => this.events.emit('changed', {}));
  }

  /**
   * Runs a change and only then delivers the events it produced. Listeners
   * therefore always see fully updated state, and a listener that triggers
   * another change gets its events delivered after the ones already waiting,
   * so everyone sees things in the order they happened.
   */
  private batch<T>(change: () => T): T {
    this.batchDepth++;
    try {
      return change();
    } finally {
      this.batchDepth--;
      this.flush();
    }
  }

  private enqueue(deliver: () => void): void {
    this.eventQueue.push(deliver);
  }

  private flush(): void {
    if (this.batchDepth > 0 || this.flushing) return;
    this.flushing = true;
    try {
      while (this.eventQueue.length > 0) this.eventQueue.shift()!();
    } finally {
      this.flushing = false;
    }
  }
}
