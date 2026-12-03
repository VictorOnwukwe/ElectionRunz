/**
 * Difficulty profiles: the single source of truth for how much help and how much pressure a run has.
 *
 * Difficulty changes pressure and assistance, never election procedure. Nothing here may touch who can
 * vote, the accreditation flow, ballot secrecy, queue eligibility, how a ballot is cast, or what the
 * correct outcome of an INEC-inspired case is. Systems read the numbers they need through small getters
 * (see `DifficultyService`); none of them branch on the level name.
 */

export const DIFFICULTY_LEVELS = ['easy', 'medium', 'hard'] as const;
export type DifficultyLevel = (typeof DIFFICULTY_LEVELS)[number];
export const DEFAULT_DIFFICULTY: DifficultyLevel = 'medium';

export function isValidDifficulty(value: unknown): value is DifficultyLevel {
  return typeof value === 'string' && (DIFFICULTY_LEVELS as readonly string[]).includes(value);
}

export interface DifficultyProfile {
  readonly level: DifficultyLevel;

  // ---- 1. Information and help ------------------------------------------------
  /** Seconds on a tutorial step before its hint appears (the prompt itself is always shown). */
  readonly tutorialHintDelaySeconds: number;
  /** Whether a help card opens with a line saying what is going on, or only with the voter's own words. */
  readonly showSituationLine: boolean;
  /** Whether the one helpful response is visually emphasised on the help card. */
  readonly emphasiseHelpfulResponse: boolean;
  /** Metres within which the floating marker over a voter who needs help is shown (null: always). */
  readonly helpMarkerRange: number | null;
  /** Size of that marker (1 = baseline). */
  readonly helpMarkerScale: number;

  // ---- 2. Escalation ------------------------------------------------------------
  /** Seconds between grumbles while the line is held up (lower = frustration builds faster). */
  readonly frustrationIntervalSeconds: number;
  /** Chance that a case nobody helped with brings the next case forward (a small knock-on problem). */
  readonly secondaryIssueChance: number;

  // ---- 3. NPC cooperation ---------------------------------------------------------
  /** 0..1. Lower means helped voters take longer to act on the help and sometimes stay grumpy. */
  readonly npcCooperation: number;

  // ---- 4. Incident frequency --------------------------------------------------------
  /** Scales how often procedural cases are rolled and started (1 = baseline). Per-run limits still apply. */
  readonly incidentRateMultiplier: number;
  /** Scales the gap between two cases (lower = cases come round again sooner). */
  readonly incidentCooldownMultiplier: number;

  // ---- 5. Civic trust ---------------------------------------------------------------
  /** Scales what a civic mistake costs. */
  readonly trustLossMultiplier: number;
  /** Scales what helping earns back. */
  readonly trustRecoveryMultiplier: number;

  // ---- 6. Overlap -------------------------------------------------------------------
  /** Most optional cases that may be active at once. */
  readonly maxConcurrentIncidents: number;
  /** When one case is already active, the chance that a roll may start a second. */
  readonly overlapChance: number;
  /** Minimum seconds between the start of one case and an overlapping second one. */
  readonly overlapMinGapSeconds: number;

  // ---- 7. Timing windows -------------------------------------------------------------
  /** Scales how long a voter waits for help, how long a help card stays open, and the walk-away grace in the line. */
  readonly interactionTimeAllowance: number;

  // ---- Arrivals (pressure, not population) ---------------------------------------------
  /** Scales how quickly voters arrive (> 1 = shorter gaps). Never raises the population caps. */
  readonly arrivalPressureMultiplier: number;
  /** Scales how often the road goes quiet for a long pause. */
  readonly longPauseMultiplier: number;
  /** Scales how often two voters arrive close together. */
  readonly arrivalBurstMultiplier: number;

  // ---- 8. Polling Unit Readiness rates (Act 2) ------------------------------------------
  /** Scales how far an improvement moves readiness (> 1 = recovers faster). Never moves it by itself. */
  readonly readinessRecoveryMultiplier: number;
  /** Scales how far a setback moves readiness (> 1 = degrades faster). Never moves it by itself. */
  readonly readinessDegradationMultiplier: number;

  // ---- 9. Observation cues (Act 2) -------------------------------------------------------
  // How loudly the polling unit points out trouble. The trouble itself is the same at every level;
  // people nearby always speak up about it. Harder levels simply add fewer overlays on top.
  /** Metres within which the player can notice a situation. */
  readonly observationNoticeRadius: number;
  /** Seconds the player must keep a situation in view to notice it. */
  readonly observationDwellSeconds: number;
  /** How wide the player's view is, either side of straight ahead. */
  readonly observationConeDegrees: number;
  /** 'strong': a marker whenever near. 'brief': a short marker once noticed. 'none': clues from people and surroundings only. */
  readonly observationMarker: 'strong' | 'brief' | 'none';
  /** Whether noticing something also shows a short "you notice..." line. */
  readonly observationContextLine: boolean;

  // ---- 10. Crowd mood (Act 2) ------------------------------------------------------------
  // Short-term feelings of the people at the polling unit. Difficulty changes how fast mood moves and
  // how much it spreads, never what causes it and never election procedure.
  /** Scales how far things going wrong raise tension (> 1 = worsens faster). */
  readonly moodDegradationMultiplier: number;
  /** Scales how fast the crowd settles on its own and how much good news helps (> 1 = recovers faster). */
  readonly moodRecoveryMultiplier: number;
  /** Scales how strongly one person's feelings pass to the people around them (1 = baseline). */
  readonly moodSpreadMultiplier: number;

  // ---- 11. Investigation cover (Act 2, Prompt 43) ------------------------------------------
  // Only a sensitive or investigative question put to a hidden fictional antagonist can move cover. Greetings,
  // small talk and ordinary polling questions are safe with everyone on every level; this never changes that.
  /** Scales how far such a question moves hidden cover (> 1 = a mistake costs more). */
  readonly coverSignalScale: number;
  /** How plainly the antagonist's guarded reaction reads: 'clear' (spelled out), 'standard' or 'subtle' (terse). */
  readonly coverCueClarity: 'clear' | 'standard' | 'subtle';
  /**
   * When the player gets to see that a revision made earlier predictions stale: 'immediate' (Easy/Medium), or
   * 'on_contradiction' (Hard: only after discovering an account that contradicts it, or an official saying so).
   */
  readonly revisionDisclosure: 'immediate' | 'on_contradiction';
  /**
   * How much the phone interprets for the player (Prompt 44): 'clear' (Easy: every lead, an explicit next step and
   * how many accounts you hold), 'standard' (Medium: leads and a brief step) or 'subtle' (Hard: one lead per
   * objective, no interpretation). Control help and where to report stay on every level; facts never change.
   */
  readonly phoneGuidance: 'clear' | 'standard' | 'subtle';

  // ---- 12. Later Acts (read by nothing yet) ---------------------------------------------
  /** 0..1. How clearly suspicious behaviour and threats will be signposted. */
  readonly threatDetectionAssistance: number;
  /** Scales how severe poor polling-unit readiness will be in later crises. */
  readonly futureReadinessPressure: number;
}

export const DIFFICULTY_PROFILES: Readonly<Record<DifficultyLevel, DifficultyProfile>> = {
  easy: {
    level: 'easy',
    tutorialHintDelaySeconds: 3,
    showSituationLine: true,
    emphasiseHelpfulResponse: true,
    helpMarkerRange: null,
    helpMarkerScale: 1.4,
    frustrationIntervalSeconds: 8,
    secondaryIssueChance: 0,
    npcCooperation: 1,
    incidentRateMultiplier: 0.5,
    incidentCooldownMultiplier: 1.6,
    trustLossMultiplier: 0.5,
    trustRecoveryMultiplier: 1.5,
    maxConcurrentIncidents: 1,
    overlapChance: 0,
    overlapMinGapSeconds: 30,
    interactionTimeAllowance: 1.5,
    arrivalPressureMultiplier: 0.85,
    longPauseMultiplier: 1.3,
    arrivalBurstMultiplier: 0.6,
    readinessRecoveryMultiplier: 1.25,
    readinessDegradationMultiplier: 0.75,
    observationNoticeRadius: 14,
    observationDwellSeconds: 0.4,
    observationConeDegrees: 70,
    observationMarker: 'strong',
    observationContextLine: true,
    moodDegradationMultiplier: 0.6,
    moodRecoveryMultiplier: 1.5,
    moodSpreadMultiplier: 0.6,
    coverSignalScale: 0.8,
    coverCueClarity: 'clear',
    revisionDisclosure: 'immediate',
    phoneGuidance: 'clear',
    threatDetectionAssistance: 1,
    futureReadinessPressure: 0.75,
  },
  // The intended experience: Act 1's existing balancing, plus occasional overlap.
  medium: {
    level: 'medium',
    tutorialHintDelaySeconds: 10,
    showSituationLine: true,
    emphasiseHelpfulResponse: false,
    helpMarkerRange: null,
    helpMarkerScale: 1,
    frustrationIntervalSeconds: 5,
    secondaryIssueChance: 0.15,
    npcCooperation: 0.8,
    incidentRateMultiplier: 1,
    incidentCooldownMultiplier: 1,
    trustLossMultiplier: 1,
    trustRecoveryMultiplier: 1,
    maxConcurrentIncidents: 2,
    overlapChance: 0.35,
    overlapMinGapSeconds: 16,
    interactionTimeAllowance: 1,
    arrivalPressureMultiplier: 1,
    longPauseMultiplier: 1,
    arrivalBurstMultiplier: 1,
    readinessRecoveryMultiplier: 1,
    readinessDegradationMultiplier: 1,
    observationNoticeRadius: 10,
    observationDwellSeconds: 1,
    observationConeDegrees: 55,
    observationMarker: 'brief',
    observationContextLine: true,
    moodDegradationMultiplier: 1,
    moodRecoveryMultiplier: 1,
    moodSpreadMultiplier: 1,
    coverSignalScale: 1,
    coverCueClarity: 'standard',
    revisionDisclosure: 'immediate',
    phoneGuidance: 'standard',
    threatDetectionAssistance: 0.6,
    futureReadinessPressure: 1,
  },
  hard: {
    level: 'hard',
    tutorialHintDelaySeconds: 22,
    showSituationLine: false,
    emphasiseHelpfulResponse: false,
    helpMarkerRange: 8,
    helpMarkerScale: 0.8,
    frustrationIntervalSeconds: 3,
    secondaryIssueChance: 0.35,
    npcCooperation: 0.55,
    incidentRateMultiplier: 1.35,
    incidentCooldownMultiplier: 0.7,
    trustLossMultiplier: 1.5,
    trustRecoveryMultiplier: 0.75,
    maxConcurrentIncidents: 2,
    overlapChance: 0.55,
    overlapMinGapSeconds: 12,
    interactionTimeAllowance: 0.7,
    arrivalPressureMultiplier: 1.2,
    longPauseMultiplier: 0.6,
    arrivalBurstMultiplier: 1.5,
    readinessRecoveryMultiplier: 0.85,
    readinessDegradationMultiplier: 1.25,
    observationNoticeRadius: 7,
    observationDwellSeconds: 1.8,
    observationConeDegrees: 40,
    observationMarker: 'none',
    observationContextLine: false,
    moodDegradationMultiplier: 1.4,
    moodRecoveryMultiplier: 0.7,
    moodSpreadMultiplier: 1.6,
    coverSignalScale: 1.2,
    coverCueClarity: 'subtle',
    revisionDisclosure: 'on_contradiction',
    phoneGuidance: 'subtle',
    threatDetectionAssistance: 0.3,
    futureReadinessPressure: 1.3,
  },
};

export function getDifficultyProfile(level: DifficultyLevel): DifficultyProfile {
  return DIFFICULTY_PROFILES[isValidDifficulty(level) ? level : DEFAULT_DIFFICULTY];
}
