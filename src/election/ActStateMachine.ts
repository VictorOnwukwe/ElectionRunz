import { TypedEmitter } from '../core/TypedEmitter';
import {
  ACT_FINAL_PHASE,
  ACT_PHASE_TRANSITIONS,
  ACT_TRANSITIONS,
  FIRST_ACT,
  FIRST_PHASE,
  firstPhaseOf,
  isPhaseOf,
  type ActId,
  type Act1Phase,
  type AnyPhase,
  type PhaseOf,
  type ProgressState,
} from './acts';

/**
 * A phase change within one act. `from` is null when the act had no phase before
 * (e.g. a restore into an act from outside it).
 */
export type PhaseChangedEvent = {
  [A in ActId]: { readonly act: A; readonly from: PhaseOf<A> | null; readonly to: PhaseOf<A> };
}[ActId];

export interface ActChangedEvent {
  readonly from: ActId;
  readonly to: ActId;
  /** The phase the new act starts in (null for an act with no phases yet). */
  readonly phase: AnyPhase | null;
}

export interface ResetEvent {
  readonly from: ProgressState;
  readonly to: ProgressState;
}

export interface ActStateEvents {
  phaseChanged: PhaseChangedEvent;
  actChanged: ActChangedEvent;
  /**
   * Fired by reset() instead of phaseChanged/actChanged, so subscribers can
   * clear their own state rather than replay a sequence of transitions.
   */
  reset: ResetEvent;
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: ProgressState,
    readonly requested: string,
  ) {
    super(`Invalid transition from ${from.act}/${from.phase ?? '-'} to ${requested}`);
    this.name = 'InvalidTransitionError';
  }
}

export interface ActStateMachineOptions {
  /**
   * When true, invalid transitions throw InvalidTransitionError so bugs surface
   * immediately in development. When false they are warned about and ignored
   * (the call returns false), so a bad call can never crash a player's run.
   */
  strict: boolean;
}

/**
 * Owns *where the player is* in the election: current act and phase.
 * Knows nothing about rendering, input, UI or the DOM.
 *
 * Other systems read `act` / `phase`, ask `canTransitionTo...`, request changes
 * through `transitionTo` / `advancePhase` / `advanceAct`, and subscribe to events.
 *
 * Events are delivered after the state has changed, in the order the changes
 * happened, even if a listener triggers another transition while handling one.
 */
export class ActStateMachine {
  readonly events = new TypedEmitter<ActStateEvents>();

  private current: ProgressState = { act: FIRST_ACT, phase: FIRST_PHASE };
  private readonly strict: boolean;
  private queue: (() => void)[] = [];
  private flushing = false;

  constructor(options: ActStateMachineOptions) {
    this.strict = options.strict;
  }

  get state(): ProgressState {
    return this.current;
  }

  get act(): ActId {
    return this.current.act;
  }

  /** Current phase, or null if the current act has no phases yet. */
  get phase(): AnyPhase | null {
    return this.current.phase;
  }

  /** True when the act is `act` and (optionally) the phase is `phase`. */
  is<A extends ActId>(act: A, phase?: PhaseOf<A>): boolean {
    return this.current.act === act && (phase === undefined || this.current.phase === phase);
  }

  // ---------------------------------------------------------------- phases

  canTransitionToPhase(to: AnyPhase): boolean {
    return this.allowedPhases().includes(to);
  }

  /** Moves to `to` if it can follow the current phase of the current act. Returns whether it happened. */
  transitionToPhase(to: AnyPhase): boolean {
    const s = this.current;
    if (!this.allowedPhases().includes(to)) return this.reject(`phase ${to}`);
    this.current = { act: s.act, phase: to } as ProgressState;
    const event = { act: s.act, from: s.phase, to } as PhaseChangedEvent;
    this.enqueue(() => this.events.emit('phaseChanged', event));
    return true;
  }

  /** Moves to the single next phase of the current act, if there is one. */
  advancePhase(): boolean {
    const next = this.allowedPhases()[0];
    if (next === undefined) return this.reject('next phase');
    return this.transitionToPhase(next);
  }

  // ------------------------------------------------------------------ acts

  /** An act can be left only once its final phase has been reached. */
  canTransitionToAct(to: ActId): boolean {
    const s = this.current;
    if (!ACT_TRANSITIONS[s.act].includes(to)) return false;
    const finalPhase: AnyPhase | null = ACT_FINAL_PHASE[s.act];
    // Acts with no declared final phase yet can't be completed, so can't be left.
    return finalPhase !== null && s.phase === finalPhase;
  }

  transitionToAct(to: ActId): boolean {
    if (!this.canTransitionToAct(to)) return this.reject(`act ${to}`);
    const from = this.current.act;
    // A new act starts in its first phase, or with no phase if it has none yet. The world is not touched.
    const phase = firstPhaseOf(to);
    this.current = { act: to, phase } as ProgressState;
    this.enqueue(() => this.events.emit('actChanged', { from, to, phase }));
    return true;
  }

  /** Moves to the next act in the arc, if the current one is complete. */
  advanceAct(): boolean {
    const next = ACT_TRANSITIONS[this.current.act][0];
    if (next === undefined) return this.reject('next act');
    return this.transitionToAct(next);
  }

  // ----------------------------------------------------------------- restore

  /**
   * Resumes directly into a saved act and phase when loading a checkpoint.
   * Bypasses step-by-step transition checks. Emits `actChanged` if the act differs,
   * then `phaseChanged` if the restored state has a phase.
   */
  restore(to: ProgressState): void {
    if (!isPhaseOf(to.act, to.phase)) {
      this.reject(`restore ${to.act}/${to.phase ?? '-'}`);
      return;
    }
    const prev = this.current;
    // Keep only where the game is: callers may pass a whole checkpoint.
    this.current = { act: to.act, phase: to.phase } as ProgressState;
    if (prev.act !== to.act) {
      this.enqueue(() => this.events.emit('actChanged', { from: prev.act, to: to.act, phase: to.phase }));
    }
    if (to.phase !== null) {
      const from = prev.act === to.act ? prev.phase : null;
      const event = { act: to.act, from, to: to.phase } as PhaseChangedEvent;
      this.enqueue(() => this.events.emit('phaseChanged', event));
    }
  }

  /** Resumes directly into an Act 1 phase. Same as `restore({ act: 'act1_vote', phase })`. */
  restorePhase(to: Act1Phase): void {
    this.restore({ act: 'act1_vote', phase: to });
  }

  // ----------------------------------------------------------------- reset

  /** Returns to the very start (Act 1, setup) and emits a single `reset` event. */
  reset(): void {
    const from = this.current;
    this.current = { act: FIRST_ACT, phase: FIRST_PHASE };
    const to = this.current;
    this.enqueue(() => this.events.emit('reset', { from, to }));
  }

  /** Drops all listeners. Call when the game is disposed. */
  dispose(): void {
    this.queue = [];
    this.events.clear();
  }

  // -------------------------------------------------------------- internals

  /** Phases that may follow the current one, from the current act's table. */
  private allowedPhases(): readonly AnyPhase[] {
    const s = this.current;
    if (s.phase === null) return [];
    const table = ACT_PHASE_TRANSITIONS[s.act] as Readonly<Record<string, readonly AnyPhase[]>>;
    return table[s.phase] ?? [];
  }

  private reject(requested: string): boolean {
    const error = new InvalidTransitionError(this.current, requested);
    if (this.strict) throw error;
    console.warn(error.message);
    return false;
  }

  /**
   * Delivers events in order. If a listener triggers another transition while we
   * are delivering, its event waits its turn instead of jumping the queue, so
   * every listener sees events in the order the state actually changed.
   */
  private enqueue(deliver: () => void): void {
    this.queue.push(deliver);
    if (this.flushing) return;
    this.flushing = true;
    try {
      while (this.queue.length > 0) this.queue.shift()!();
    } finally {
      this.flushing = false;
    }
  }
}
