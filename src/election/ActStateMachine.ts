import { TypedEmitter } from '../core/TypedEmitter';
import {
  ACT1_TRANSITIONS,
  ACT_FINAL_PHASE,
  ACT_TRANSITIONS,
  FIRST_ACT,
  FIRST_PHASE,
  type ActId,
  type Act1Phase,
  type ProgressState,
} from './acts';

export interface PhaseChangedEvent {
  readonly act: 'act1_vote';
  readonly from: Act1Phase;
  readonly to: Act1Phase;
}

export interface ActChangedEvent {
  readonly from: ActId;
  readonly to: ActId;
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
  get phase(): Act1Phase | null {
    return this.current.phase;
  }

  /** True when the act is `act` and (optionally) the phase is `phase`. */
  is(act: ActId, phase?: Act1Phase): boolean {
    return this.current.act === act && (phase === undefined || this.current.phase === phase);
  }

  // ---------------------------------------------------------------- phases

  canTransitionToPhase(to: Act1Phase): boolean {
    const s = this.current;
    return s.act === 'act1_vote' && ACT1_TRANSITIONS[s.phase].includes(to);
  }

  /** Moves to `to` if allowed. Returns whether the transition happened. */
  transitionToPhase(to: Act1Phase): boolean {
    const s = this.current;
    if (s.act !== 'act1_vote' || !ACT1_TRANSITIONS[s.phase].includes(to)) {
      return this.reject(`phase ${to}`);
    }
    this.current = { act: 'act1_vote', phase: to };
    this.enqueue(() => this.events.emit('phaseChanged', { act: 'act1_vote', from: s.phase, to }));
    return true;
  }

  /** Moves to the single next phase of the current act, if there is one. */
  advancePhase(): boolean {
    const s = this.current;
    const next = s.act === 'act1_vote' ? ACT1_TRANSITIONS[s.phase][0] : undefined;
    if (next === undefined) return this.reject('next phase');
    return this.transitionToPhase(next);
  }

  // ------------------------------------------------------------------ acts

  /** An act can be left only once its final phase has been reached. */
  canTransitionToAct(to: ActId): boolean {
    const s = this.current;
    if (!ACT_TRANSITIONS[s.act].includes(to)) return false;
    const finalPhase = ACT_FINAL_PHASE[s.act];
    // Acts with no declared final phase yet can't be completed, so can't be left.
    return finalPhase !== null && s.phase === finalPhase;
  }

  transitionToAct(to: ActId): boolean {
    if (!this.canTransitionToAct(to)) return this.reject(`act ${to}`);
    const from = this.current.act;
    // `to` is never act1_vote here (nothing transitions back to it), so phase is null.
    this.current = { act: to, phase: null } as ProgressState;
    this.enqueue(() => this.events.emit('actChanged', { from, to }));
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
   * Resumes directly into a specific Act 1 phase when loading a checkpoint.
   * Bypasses step-by-step transition checks and emits `phaseChanged`.
   */
  restorePhase(to: Act1Phase): void {
    const from = (this.current.phase ?? FIRST_PHASE) as Act1Phase;
    this.current = { act: 'act1_vote', phase: to };
    this.enqueue(() => this.events.emit('phaseChanged', { act: 'act1_vote', from, to }));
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
