import type { TranslationKey } from '../../core/i18n/translations';

export const ASSISTANCE_CATEGORIES = [
  'PROCEDURAL_GUIDANCE',
  'ACCESSIBILITY',
  'ACCREDITATION_EXCEPTION',
  'BALLOT_EXCEPTION',
  'QUEUE_EXCEPTION',
] as const;
export type AssistanceCategory = (typeof ASSISTANCE_CATEGORIES)[number];

/**
 * One person who may need the player's help, attached at run time to an ordinary roster voter by a procedural
 * scenario (e.g. `priority_assistance`). Goes through `VoterAssistance` and the shared help card.
 *
 * History: Act 1 originally also had three fixed, stand-alone helpers (lost / first-time / elderly voter) with
 * their own bodies outside the NPC roster. They were removed after Prompt 42: they had no stable identity, no
 * casual conversation path and a permanent help marker, which conflicts with the universal-NPC invariants.
 */
export interface AssistanceDef {
  readonly id: string;
  readonly category: AssistanceCategory;
  /** Where the player must stand near to talk (a scenario's voter stands still while waiting). */
  readonly x: number;
  readonly z: number;
  /** Metres within which the player can talk to them. */
  readonly radius: number;
  readonly speakerKey: TranslationKey;
  /** What the player sees or hears happen first (optional): situation, then observation, then the ask. */
  readonly situationKey?: TranslationKey;
  /** What they ask. */
  readonly askKey: TranslationKey;
  /** The one helpful thing the player can do (button label). */
  readonly helpKey: TranslationKey;
  /** What is shown once the player has helped: the answer and a short thank-you. */
  readonly resultKey: TranslationKey;
  /** A small civic reward for helping. Granted once per request per run. */
  readonly civicDelta: number;
  /** Created by a scenario at run time (as opposed to a fixed person). */
  readonly dynamic?: boolean;
}
