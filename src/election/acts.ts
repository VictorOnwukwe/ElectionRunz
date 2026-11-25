/**
 * Top-level act and phase definitions. Pure data and types: no Three.js, no DOM.
 *
 * Acts follow the full game arc (see PRD.md). Only Act 1 has phases so far;
 * later acts get their phase lists when they are built, not before.
 */

export const ACT_IDS = [
  'act1_vote',
  'act2_polling',
  'act3_count',
  'act4_follow',
  'act5_collation',
  'act6_higher_collation',
  'act7_declaration',
] as const;

export type ActId = (typeof ACT_IDS)[number];

/** Act 1 phases, in the order the player experiences them. */
export const ACT1_PHASES = [
  'setup',
  'arrival',
  'tutorial',
  'queue',
  'accreditation',
  'ballot_received',
  'voting',
  'ballot_cast',
  'complete',
] as const;

export type Act1Phase = (typeof ACT1_PHASES)[number];

export const FIRST_ACT = 'act1_vote' satisfies ActId;
export const FIRST_PHASE = 'setup' satisfies Act1Phase;

/**
 * Where the game is. `phase` is only meaningful for acts that define phases;
 * for the others it is `null` until those acts are implemented.
 */
export type ProgressState =
  | { readonly act: 'act1_vote'; readonly phase: Act1Phase }
  | { readonly act: Exclude<ActId, 'act1_vote'>; readonly phase: null };

/** Phases that can follow each Act 1 phase. Anything not listed is invalid. */
export const ACT1_TRANSITIONS: Readonly<Record<Act1Phase, readonly Act1Phase[]>> = {
  setup: ['arrival'],
  arrival: ['tutorial'],
  tutorial: ['queue'],
  queue: ['accreditation'],
  accreditation: ['ballot_received'],
  ballot_received: ['voting'],
  voting: ['ballot_cast'],
  ballot_cast: ['complete'],
  complete: [],
};

/**
 * Act-to-act transitions. An act may only be left from its final phase, and the
 * machine enforces that. Acts 2-7 have no phases yet, so for now only the
 * Act 1 -> Act 2 handoff is reachable in practice.
 */
export const ACT_TRANSITIONS: Readonly<Record<ActId, readonly ActId[]>> = {
  act1_vote: ['act2_polling'],
  act2_polling: ['act3_count'],
  act3_count: ['act4_follow'],
  act4_follow: ['act5_collation'],
  act5_collation: ['act6_higher_collation'],
  act6_higher_collation: ['act7_declaration'],
  act7_declaration: [],
};

/** The phase an act must have reached before the player can move on from it. */
export const ACT_FINAL_PHASE: Readonly<Record<ActId, Act1Phase | null>> = {
  act1_vote: 'complete',
  // Later acts will declare their own final phase when they get phases.
  act2_polling: null,
  act3_count: null,
  act4_follow: null,
  act5_collation: null,
  act6_higher_collation: null,
  act7_declaration: null,
};
