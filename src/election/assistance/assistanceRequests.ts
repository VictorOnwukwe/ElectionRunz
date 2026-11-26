import type { TranslationKey } from '../../core/i18n/translations';

export const ASSISTANCE_REQUEST_IDS = ['lost_voter_queue', 'first_time_voter_steps', 'elderly_voter_waiting'] as const;
export type AssistanceRequestId = (typeof ASSISTANCE_REQUEST_IDS)[number];

export const ASSISTANCE_CATEGORIES = [
  'PROCEDURAL_GUIDANCE',
  'ACCESSIBILITY',
  'ACCREDITATION_EXCEPTION',
  'BALLOT_EXCEPTION',
  'QUEUE_EXCEPTION',
] as const;
export type AssistanceCategory = (typeof ASSISTANCE_CATEGORIES)[number];

/**
 * One person who may need the player's help, whether fixed in place (the three below) or attached at run
 * time to a voter by a procedural scenario. Both go through the same `VoterAssistance` and the same card.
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

export interface AssistanceRequestDef extends AssistanceDef {
  readonly id: AssistanceRequestId;
  readonly yaw: number;
}

/**
 * The three voter-assistance moments of Act 1. They are plain, one-step requests:
 * ask -> help (or "not now") -> thanks. No branching, no choices between answers.
 * The player is a fellow voter here, never an official, and gives only the same
 * general directions anyone standing in the line could give.
 */
export const ASSISTANCE_REQUESTS: readonly AssistanceRequestDef[] = [
  {
    id: 'lost_voter_queue',
    category: 'PROCEDURAL_GUIDANCE',
    civicDelta: 1,
    x: -1.8,
    z: 9.2,
    yaw: Math.PI * 0.25,
    radius: 2.2,
    speakerKey: 'assist.lost.speaker',
    askKey: 'assist.lost.ask',
    helpKey: 'assist.lost.help',
    resultKey: 'assist.lost.result',
  },
  {
    id: 'first_time_voter_steps',
    category: 'PROCEDURAL_GUIDANCE',
    civicDelta: 1,
    x: 5.9,
    z: 6.4,
    yaw: -Math.PI * 0.6,
    radius: 2.2,
    speakerKey: 'assist.firstTime.speaker',
    askKey: 'assist.firstTime.ask',
    helpKey: 'assist.firstTime.help',
    resultKey: 'assist.firstTime.result',
  },
  {
    id: 'elderly_voter_waiting',
    category: 'ACCESSIBILITY',
    civicDelta: 1,
    x: -0.4,
    z: 4.6,
    yaw: Math.PI * 0.55,
    radius: 2.2,
    speakerKey: 'assist.elderly.speaker',
    askKey: 'assist.elderly.ask',
    helpKey: 'assist.elderly.help',
    resultKey: 'assist.elderly.result',
  },
];

export function getAssistanceRequest(id: string): AssistanceRequestDef | undefined {
  return ASSISTANCE_REQUESTS.find((r) => r.id === id);
}
