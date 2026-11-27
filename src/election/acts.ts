/**
 * Top-level act and phase definitions. Pure data and types: no Three.js, no DOM.
 *
 * Acts follow the full game arc (see PRD.md). Acts 1 and 2 have phases so far;
 * later acts get their phase lists when they are built, not before. Everything
 * the state machine needs about an act lives in the tables below.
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

/**
 * Act 2 phases: what is *dominant* at the polling unit after the player has voted. They are not a
 * script. Procedural cases and (later) incidents keep happening whatever the phase; a phase says what
 * the unit is mostly about right now, and later Act 2 systems move it as the situation changes.
 *
 * - observe_polling:    voting goes on; the player watches the process.
 * - civic_assistance:   voters need help and the player can give it.
 * - pressure_building:  confidence wobbles (rumours, delays, crowding).
 * - incident_response:  an incident needs attention now.
 * - stabilization:      the unit settles after pressure or an incident.
 * - pre_close:          the end of polling approaches.
 * - complete:           Act 2 is over; Act 3 (the count) can begin.
 */
export const ACT2_PHASES = [
  'observe_polling',
  'civic_assistance',
  'pressure_building',
  'incident_response',
  'stabilization',
  'pre_close',
  'complete',
] as const;

export type Act2Phase = (typeof ACT2_PHASES)[number];

export const FIRST_ACT = 'act1_vote' satisfies ActId;
export const FIRST_PHASE = 'setup' satisfies Act1Phase;

/**
 * Every act's phases, in order. An act with an empty list has not been built yet: while
 * the game is in it, `phase` is null. To give a later act phases, list them here and add
 * the act's rows to ACT_PHASE_TRANSITIONS and ACT_FINAL_PHASE; the state machine reads
 * these tables and needs no change.
 */
export const ACT_PHASES = {
  act1_vote: ACT1_PHASES,
  act2_polling: ACT2_PHASES,
  act3_count: [],
  act4_follow: [],
  act5_collation: [],
  act6_higher_collation: [],
  act7_declaration: [],
} as const satisfies Readonly<Record<ActId, readonly string[]>>;

/** The phases of one act (never, for an act with no phases yet). */
export type PhaseOf<A extends ActId> = (typeof ACT_PHASES)[A][number];
/** Any phase of any act. */
export type AnyPhase = PhaseOf<ActId>;
/** What `phase` holds while the game is in act A: one of its phases, or null if it has none yet. */
export type PhaseSlot<A extends ActId> = [PhaseOf<A>] extends [never] ? null : PhaseOf<A>;

/**
 * Where the game is. `phase` is one of the current act's phases, or `null` for an
 * act that has no phases yet.
 */
export type ProgressState = { [A in ActId]: { readonly act: A; readonly phase: PhaseSlot<A> } }[ActId];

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
 * Act 2 is not linear: the unit can calm down, heat up again, or have an incident at most points.
 * The FIRST entry of each row is the natural forward step (what `advancePhase()` takes). The only
 * fixed rules: an incident is always followed by stabilization or more pressure, never by a quiet
 * phase directly; and Act 2 ends only from pre_close.
 */
export const ACT2_TRANSITIONS: Readonly<Record<Act2Phase, readonly Act2Phase[]>> = {
  observe_polling: ['civic_assistance', 'pressure_building', 'incident_response', 'pre_close'],
  civic_assistance: ['pressure_building', 'observe_polling', 'incident_response', 'pre_close'],
  pressure_building: ['incident_response', 'stabilization', 'observe_polling', 'pre_close'],
  incident_response: ['stabilization', 'pressure_building'],
  stabilization: ['pre_close', 'observe_polling', 'civic_assistance', 'pressure_building', 'incident_response'],
  pre_close: ['complete', 'incident_response'],
  complete: [],
};

/** Phase-to-phase transitions for every act. Acts without phases have no rows. */
export const ACT_PHASE_TRANSITIONS: { readonly [A in ActId]: Readonly<Record<PhaseOf<A>, readonly PhaseOf<A>[]>> } = {
  act1_vote: ACT1_TRANSITIONS,
  act2_polling: ACT2_TRANSITIONS,
  act3_count: {},
  act4_follow: {},
  act5_collation: {},
  act6_higher_collation: {},
  act7_declaration: {},
};

/**
 * Act-to-act transitions. An act may only be left from its final phase, and the
 * machine enforces that. Acts 3-7 have no phases yet.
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

/** The phase an act must have reached before the player can move on from it (null: the act cannot be completed yet). */
export const ACT_FINAL_PHASE: { readonly [A in ActId]: PhaseOf<A> | null } = {
  act1_vote: 'complete',
  act2_polling: 'complete',
  // Later acts will declare their own final phase when they get phases.
  act3_count: null,
  act4_follow: null,
  act5_collation: null,
  act6_higher_collation: null,
  act7_declaration: null,
};

/** The phase an act starts in: its first listed phase, or null if it has none yet. */
export function firstPhaseOf(act: ActId): AnyPhase | null {
  const phases: readonly AnyPhase[] = ACT_PHASES[act];
  return phases[0] ?? null;
}

/** Whether `phase` is one of `act`'s phases (null is valid only for an act with no phases). */
export function isPhaseOf(act: ActId, phase: unknown): boolean {
  const phases: readonly string[] = ACT_PHASES[act];
  return phase === null ? phases.length === 0 : typeof phase === 'string' && phases.includes(phase);
}
