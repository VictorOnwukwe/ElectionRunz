import type { TranslationKey } from '../../core/i18n/translations';
import type { Civilian, Point2 } from '../../npc/Civilian';
import type { PollingPopulationDirector } from '../../npc/PollingPopulationDirector';
import type { PollingStationPoses } from '../../world/markers';
import type { AssistanceCategory } from '../assistance/assistanceRequests';
import type { QueueSystem } from '../queue/QueueSystem';

/**
 * Fictionalised polling-unit cases inspired by how INEC polling units work. Simplified on purpose: the game
 * teaches process literacy and is not a substitute for official guidance.
 */
export const SCENARIO_IDS = [
  'wrong_polling_unit',
  'queue_signage_confusion',
  'priority_assistance',
  'fingerprint_fallback',
  'spoiled_ballot',
  'phone_in_cubicle',
  'bvas_malfunction',
  'queue_cutoff',
] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

/** Cases that come up by chance. `queue_cutoff` is a state, started only by the debug trigger for now. */
export type RolledScenarioId = Exclude<ScenarioId, 'queue_cutoff'>;

export interface ScenarioCaseTuning {
  readonly weight: number;
  readonly perRun: number;
  readonly cooldownSeconds: number;
  readonly civicDelta: number;
  readonly waitSeconds: number;
}

export interface ScenarioTuning {
  readonly enabled: boolean;
  readonly openingQuietSeconds: number;
  readonly rollIntervalSeconds: readonly [number, number];
  readonly triggerProbability: number;
  readonly globalCooldownSeconds: number;
  readonly categoryCooldownSeconds: number;
  readonly armTimeoutSeconds: number;
  readonly fallbackFailureProbability: number;
  readonly cases: Readonly<Record<RolledScenarioId, ScenarioCaseTuning>>;
}

/** What a case may use. Kept small: the queue, the people, the station poses, dice, and a way to tell the player. */
export interface ScenarioContext {
  readonly queue: QueueSystem;
  readonly population: PollingPopulationDirector;
  readonly stations: PollingStationPoses;
  readonly tuning: ScenarioTuning;
  random(): number;
  /**
   * How long a helped voter takes to act on the help, as a multiple of the baseline (1 = fully cooperative).
   * Comes from the difficulty profile; it never changes what the voter ends up doing.
   */
  responseDelay(): number;
  /** A short line from the polling unit's officials, shown if the player is near enough to see it. */
  notice(key: TranslationKey, at?: Point2): void;
  /** The voter has left the polling unit (or been removed). */
  isGone(civ: Civilian): boolean;
}

export type ScenarioPhase = 'waiting' | 'resolving';

export interface ScenarioInstance {
  readonly instanceId: string;
  readonly def: ScenarioDefinition;
  readonly civ: Civilian | null;
  readonly requestId: string | null;
  phase: ScenarioPhase;
  helped: boolean;
  /** Seconds the case waits for help (or, for equipment trouble, how long it lasts). */
  waitLeft: number;
  step: string;
  timer: number;
}

export interface ScenarioKeys {
  readonly speaker: TranslationKey;
  /** What the player sees or hears happen first. */
  readonly situation: TranslationKey;
  readonly ask: TranslationKey;
  /** The one helpful response. */
  readonly help: TranslationKey;
  readonly result: TranslationKey;
}

export interface ScenarioDefinition {
  readonly id: ScenarioId;
  readonly category: AssistanceCategory;
  /** Present for cases that put a voter in front of the player; absent for process-wide states. */
  readonly keys?: ScenarioKeys;
  /** Can this voter be given this case right now? (Trigger condition and NPC eligibility in one.) */
  eligible?(civ: Civilian, ctx: ScenarioContext): boolean;
  /**
   * Takes the voter over and returns where the player should come to talk (or null if it cannot start).
   * `civ` is null for cases about the whole process.
   */
  begin(civ: Civilian | null, ctx: ScenarioContext): Point2 | null;
  /** The waiting is over: the player helped, or nobody did. Sets up how it plays out. */
  resolve(inst: ScenarioInstance, ctx: ScenarioContext, helped: boolean): void;
  /** Advances the outcome. Returns true when the case is finished. */
  tick(inst: ScenarioInstance, ctx: ScenarioContext, dt: number): boolean;
  /** Undoes anything the case left behind: flags, holds, queue changes. Safe to call at any point. */
  cleanup(inst: ScenarioInstance, ctx: ScenarioContext): void;
}
