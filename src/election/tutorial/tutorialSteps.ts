import type { TranslationKey } from '../../core/i18n/translations';
import type { Act1Phase } from '../acts';

export const TUTORIAL_STEP_IDS = ['movement', 'look', 'approach', 'interact', 'joinQueue'] as const;
export type TutorialStepId = (typeof TUTORIAL_STEP_IDS)[number];

/** The interaction the tutorial's "interact" step waits for. */
export const TUTORIAL_INTERACTION_ID = 'info_board';

/**
 * What the tutorial can observe. Plain numbers and booleans, so the tutorial
 * never touches Three.js, the DOM, or input devices. Whatever the device,
 * `travelled` and `looked` are measured on what the player and camera actually did.
 */
export interface TutorialSignals {
  /** Cumulative metres actually walked (after collision). */
  travelled: number;
  /** Cumulative radians of camera rotation actually applied. */
  looked: number;
  /** Player is inside the arrival zone right now. */
  inArrivalZone: boolean;
  /** The queue system confirms the player is a member. */
  queued: boolean;
}

export interface TutorialThresholds {
  moveDistance: number;
  lookRadians: number;
  /** Seconds on a step before its hint shows. Never advances a step. */
  hintDelaySeconds: number;
}

export interface StepContext {
  /** Observations right now. */
  readonly signals: Readonly<TutorialSignals>;
  /** Observations at the moment this step started. Progress is measured against these. */
  readonly baseline: Readonly<TutorialSignals>;
  readonly thresholds: Readonly<TutorialThresholds>;
  /** Interaction ids used since this step started. */
  readonly interactions: ReadonlySet<string>;
}

export interface TutorialStepDefinition {
  readonly id: TutorialStepId;
  /**
   * Entry condition: the step can only run while the act state machine is in
   * this phase, and only after the previous step finished.
   */
  readonly phase: Act1Phase;
  readonly promptKey: TranslationKey;
  readonly hintKey: TranslationKey;
  /** Completion condition. Never time-based. */
  isComplete(ctx: StepContext): boolean;
}

/**
 * The tutorial, in order. Steps 1-3 run in the `arrival` phase; finishing the
 * approach moves Act 1 on to `tutorial`, where steps 4-5 run; joining the queue
 * moves Act 1 on to `queue`.
 */
export const TUTORIAL_STEPS: readonly TutorialStepDefinition[] = [
  {
    id: 'movement',
    phase: 'arrival',
    promptKey: 'tutorial.step.movement.prompt',
    hintKey: 'tutorial.step.movement.hint',
    isComplete: ({ signals, baseline, thresholds }) =>
      signals.travelled - baseline.travelled >= thresholds.moveDistance,
  },
  {
    id: 'look',
    phase: 'arrival',
    promptKey: 'tutorial.step.look.prompt',
    hintKey: 'tutorial.step.look.hint',
    isComplete: ({ signals, baseline, thresholds }) =>
      signals.looked - baseline.looked >= thresholds.lookRadians,
  },
  {
    id: 'approach',
    phase: 'arrival',
    promptKey: 'tutorial.step.approach.prompt',
    hintKey: 'tutorial.step.approach.hint',
    isComplete: ({ signals }) => signals.inArrivalZone,
  },
  {
    id: 'interact',
    phase: 'tutorial',
    promptKey: 'tutorial.step.interact.prompt',
    hintKey: 'tutorial.step.interact.hint',
    isComplete: ({ interactions }) => interactions.has(TUTORIAL_INTERACTION_ID),
  },
  {
    id: 'joinQueue',
    phase: 'tutorial',
    promptKey: 'tutorial.step.joinQueue.prompt',
    hintKey: 'tutorial.step.joinQueue.hint',
    // Only the queue system can confirm this. Pressing a button is not enough.
    isComplete: ({ signals }) => signals.queued,
  },
];
