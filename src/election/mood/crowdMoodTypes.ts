/**
 * Crowd mood: how the people at the polling unit feel right now. It is short-lived by design: it rises
 * with what is going wrong in front of them, falls back toward calm by itself, and is never saved, summed
 * up over the day or shown as a score. Civic Trust (long-term public confidence) and Polling Unit
 * Readiness (organisational resilience) are separate things and neither reads or writes this.
 */
export const CROWD_MOOD_STATES = ['calm', 'concerned', 'frustrated', 'anxious', 'panicked'] as const;
export type CrowdMoodState = (typeof CROWD_MOOD_STATES)[number];

/** One-off things that happen. `amount` > 0 raises tension, < 0 settles the crowd. */
export const CROWD_MOOD_EVENTS = [
  'rumor',
  'argument',
  'disorder',
  'line_cutoff',
  'case_ignored',
  'grumble',
  'assistance_success',
  'reassurance',
] as const;
export type CrowdMoodEvent = (typeof CROWD_MOOD_EVENTS)[number];

/** What the crowd can see right now, as plain data. Sampled continuously; the game builds it, tests build it by hand. */
export interface CrowdMoodSample {
  /** The line cannot move (equipment trouble). */
  readonly queueHeld: boolean;
  readonly queueClosed: boolean;
  readonly queueLength: number;
  /** Voters held at the accreditation desk by a fault. */
  readonly accreditationDelayed: boolean;
  /** People standing around the polling unit (not departed). Bigger crowds spread feelings faster. */
  readonly crowdSize: number;
}

/**
 * How each mood changes what people do. Every field is a gentle nudge on behaviour that already exists;
 * none of them changes election procedure (who may vote, accreditation, ballot secrecy, queue order).
 */
export interface CrowdMoodEffects {
  /** Scales the gap between ambient chatter lines (< 1 = people talk more often). */
  readonly chatterIntervalScale: number;
  /** Chance that the next chatter line is about the mood rather than the weather and the wait. */
  readonly moodLineChance: number;
  /** Scales idle sway on people standing still (fidgeting). */
  readonly fidgetScale: number;
  /** Multipliers on what voters do after voting (relative weights, then renormalised). */
  readonly postVoteWeights: {
    readonly leave: number;
    readonly observe: number;
    readonly socialize: number;
    readonly stand_alone: number;
  };
  /** Chance that a voter who has not yet joined the line decides to go home instead. Never applies to anyone in the line. */
  readonly turnAwayChance: number;
  /** Scales how long people linger in groups or on their own (> 1 = stay longer). */
  readonly idleDwellScale: number;
  /** 0..1. How readily people follow guidance and settle when helped (feeds the cases' cooperation). */
  readonly cooperation: number;
}

export interface CrowdMoodSnapshot {
  readonly state: CrowdMoodState;
  /** 0..100 and short-lived. Debug and tests only; never shown to the player or saved. */
  readonly intensity: number;
}
