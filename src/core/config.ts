import { PLAYER_RADIUS } from '../world/collision';
/**
 * Central configuration. Keep values here rather than scattered through code.
 * This is intentionally a plain object, not a framework.
 */

const isDev = import.meta.env.DEV;
const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');

/** `?debug=1` forces debug on (e.g. on a production build); `?debug=0` forces it off. */
function flag(name: string, fallback: boolean): boolean {
  const value = params.get(name);
  if (value === null) return fallback;
  return value === '1' || value === 'true';
}

export const config = {
  debug: {
    enabled: flag('debug', isDev),
    showFps: flag('fps', isDev),
    showMarkers: flag('markers', false),
    showQueue: flag('queue', false),
    /** Pedestrian debugging: collider boxes + body radii, and walking routes. Toggle live with F6 / F7. */
    showColliders: flag('colliders', false),
    showRoutes: flag('routes', false),
    /** Invalid act/phase transitions throw instead of being ignored. On in dev. */
    strictState: flag('strict', isDev),
  },

  renderer: {
    antialias: true,
    /** Caps devicePixelRatio. High-DPI phones are the main fill-rate risk. */
    maxPixelRatio: 2,
    smallScreenPixelRatio: 1.5,
    shadows: true,
    /** One modest shadow map; mobile performance matters from day one. */
    shadowMapSize: 1024,
    clearColor: 0xbfd1de,
  },

  camera: {
    fov: 60,
    near: 0.1,
    far: 500,
    /** Approach view looking from the roadside into the school gate. */
    position: { x: 0, y: 5.2, z: 27.5 },
    lookAt: { x: 0, y: 1.5, z: 12.0 },
    /** Third-person follow camera used once the player has control. */
    follow: {
      distance: 7,
      /** Radians above the horizon. */
      pitch: 0.55,
      minPitch: 0.12,
      maxPitch: 1.15,
      /** Height above the player's feet that the camera looks at. */
      targetHeight: 1.5,
      /** How quickly the camera catches up with the player (higher = tighter). */
      followSharpness: 10,
      /** Seconds to blend from the establishing shot into the follow view. */
      blendSeconds: 0.9,
    },
  },

  player: {
    walkSpeed: 3.0,
    sprintSpeed: 5.0,
    /** Collision radius in metres. */
    radius: PLAYER_RADIUS,
    /** How quickly the character turns to face its direction of travel. */
    turnSharpness: 14,
    /** The player may not leave the ground plane. */
    bounds: 29,
  },

  input: {
    /** Radians of camera rotation per pixel dragged. */
    mouseLookSensitivity: 0.0035,
    touchLookSensitivity: 0.006,
    /** Pixels of drag at which the touch stick is fully pushed. */
    stickRadius: 56,
    stickDeadzone: 0.2,
    /** Touches that start left of this fraction of the screen width drive movement. */
    stickZoneFraction: 0.45,
  },

  accreditation: {
    /** Seconds the verification runs. Short on purpose: this is a teaching beat, not a minigame. */
    verifySeconds: 2.6,
    /** Seconds the success result stays up before the panel closes and control returns. */
    successHoldSeconds: 1.1,
  },

  completion: {
    /** Seconds the "your vote has been cast" note stays up before Act 1 is marked complete. */
    confirmationSeconds: 2.2,
    /** Seconds the end-of-Act-1 card stays up if the player does not dismiss it. */
    messageSeconds: 14,
  },

  ballot: {
    electionTitle: 'National Civic Assembly Election',
    paperTitle: 'Official Ballot Paper',
    serialPrefix: 'PU01-2026',
    /**
     * Neutrality rules for this list (see ballotNeutrality.test.ts):
     * - Entirely invented names, acronyms and symbols. None may match a real Nigerian party.
     * - Listed alphabetically by name, so position carries no meaning. Do not reorder.
     * - Every entry has the same fields and no slogan or other campaign text.
     * - Colours are light tints of similar brightness; colour is never the only cue (name + mark are shown).
     */
    parties: [
      { id: 'amber_lantern', name: 'Amber Lantern Union', acronym: 'ALU', symbol: 'Lantern', mark: '●', color: '#d9a441' },
      { id: 'blue_heron', name: 'Blue Heron Alliance', acronym: 'BHA', symbol: 'Heron', mark: '▲', color: '#58a6e8' },
      { id: 'cedar_compass', name: 'Cedar Compass League', acronym: 'CCL', symbol: 'Compass', mark: '■', color: '#7fc8a0' },
      { id: 'violet_kite', name: 'Violet Kite Forum', acronym: 'VKF', symbol: 'Kite', mark: '◆', color: '#b794e8' },
    ],
  },

  queue: {
    /** Civilians already standing in line when the player arrives (slots 1..N). */
    civilianCount: 3,
    /**
     * Seconds the front civilian is served after. Slower than arrivals can build a line, so there is a real
     * line to stand in (about 2-3 people at the usual join time) instead of an empty lane.
     */
    releaseIntervalSeconds: 13,
    /** Each voter is served after this base interval varied by up to +/-40%, so the line never ticks like a clock. */
    releaseJitter: 0.4,
    civilianSpeed: 1.6,
    /** Metres from the front slot within which the player counts as at the front. */
    arriveRadius: 1.0,
    /** Walk-away rule: further than this from your slot... */
    driftDistance: 8,
    /** ...for this many seconds in a row, and you lose your place. */
    driftGraceSeconds: 5,
    /** Whether the queue advances autonomously even when player has not joined. */
    autoAdvance: true,
    maxQueueCapacity: 8,
  },

  population: {
    initialVoters: 8,
    minActiveVoters: 5,
    maxActiveVoters: 16,
    arrivalIntervalSeconds: [12, 28] as const,
    longPauseProbability: 0.25,
    longPauseSeconds: [25, 45] as const,
    arrivalBurstProbability: 0.15,
    maxQueueSize: 8,
    maxTotalCivilians: 20,
    leaveProbability: 0.55,
    observeProbability: 0.20,
    socializeProbability: 0.15,
    standAloneProbability: 0.10,
    preVotePauseProbability: 0.15,
    /** After a queue cutoff, this many more voters arrive and are turned away; then arrivals stop. */
    lateArrivalsAfterCutoff: 2,
    postVoteDistribution: {
      immediate: 0.10,
      temporaryStay: 0.25,
      longStay: 0.40,
      leaveAndReturn: 0.25,
    },
    reservedQueueThroughput: 5,
    maxPostVoteCivilians: 12,
  },

  /**
   * Civic Courage: how willing people are to stay engaged. A single small number, nudged by help
   * the player gives or civic discipline. Rewards are deliberately small and capped so nothing can be farmed.
   */
  /**
   * Observation (Act 2): what counts as a situation worth noticing, and how often cues may appear.
   * How loud the cues are comes from the difficulty profile; the trouble itself never changes with it.
   */
  observation: {
    scanIntervalSeconds: 0.25,
    startDelaySeconds: 2,
    endGraceSeconds: 4,
    /** A line of this many is "pressure". Lines are rarely longer than 3, so this is uncommon on purpose. */
    queuePressureLength: 3,
    crowdSize: 4,
    crowdRadius: 2.5,
    blockedSeconds: 3,
    clueRadius: 9,
    clueGapSeconds: 6,
    minLineGapSeconds: 10,
    strongMarkerRange: 18,
    briefMarkerSeconds: 8,
    maxMarkers: 3,
  },

  /**
   * Crowd mood (Act 2): short-term. Continuous pressures push tension up only to their own ceiling, one-off
   * events add or remove fixed amounts, and tension always drifts back toward calm. Thresholds are for
   * entering a state; a state is left only once tension is `hysteresis` below its threshold.
   */
  mood: {
    thresholds: { concerned: 20, frustrated: 40, anxious: 60, panicked: 80 },
    hysteresis: 6,
    decayBase: 0.5,
    decayPerPoint: 0.02,
    /**
     * Tension per second, and the highest tension that pressure can reach on its own. At Medium, pressure and
     * settling balance where rate = decayBase + decayPerPoint x tension: a stalled line alone runs into its
     * ceiling (anxious), a late desk holds people around 50, a closed line around 45, a long line around 25. Hard pushes harder
     * and settles slower, so it meets the ceiling instead.
     */
    pressures: {
      queueHeld: { rate: 3.0, ceiling: 70 },
      accreditationDelayed: { rate: 1.5, ceiling: 55 },
      queueClosed: { rate: 1.4, ceiling: 60 },
      longQueue: { rate: 1.0, ceiling: 45 },
    },
    longQueueLength: 5,
    /** One-off changes in tension (negative settles the crowd). */
    events: {
      rumor: 8,
      argument: 10,
      disorder: 18,
      line_cutoff: 8,
      case_ignored: 6,
      grumble: 1.5,
      assistance_success: -10,
      reassurance: -12,
    },
    spread: { rate: 0.35, from: 20, cap: 70, crowdFull: 8, gain: 0.35 },
  },

  /**
   * Polling Unit Readiness (Act 2): the unit's organisation and resilience, separate from Civic Trust.
   * Every dimension starts at the same neutral value at every difficulty; difficulty only scales how
   * far each later change moves it (see the readiness* fields of the difficulty profiles).
   */
  readiness: {
    min: 0,
    max: 100,
    start: {
      crowd_stability: 60,
      access_awareness: 60,
      observation_coverage: 60,
      incident_resolution: 60,
      information_quality: 60,
    },
    /** Crowd order and resolving problems matter most; normalised, so they need not sum to 1. */
    weights: {
      crowd_stability: 0.25,
      access_awareness: 0.15,
      observation_coverage: 0.2,
      incident_resolution: 0.25,
      information_quality: 0.15,
    },
    bands: { fragileBelow: 30, strainedBelow: 50, steadyBelow: 75 },
  },

  /**
   * The election clock: fictional time only (not real polling hours). Start 08:30, close 14:30 =
   * 360 fictional minutes; at timeScale 10 that is about 36 real minutes, inside the 30-40 minute
   * release target. Reaching "polls_close" is a milestone only; it does not end voting in this build.
   */
  clock: {
    startMinutes: 8 * 60 + 30,
    timeScale: 10,
    maxFrameSeconds: 0.25,
    milestones: [
      { id: 'polls_open', atMinutes: 8 * 60 + 30 },
      { id: 'midday', atMinutes: 12 * 60 + 30 },
      { id: 'pre_close', atMinutes: 14 * 60 },
      { id: 'polls_close', atMinutes: 14 * 60 + 30 },
    ],
    reading: { slowFactor: 0.25, allowanceSeconds: 20, refillPerSecond: 0.2 },
  },

  civic: {
    start: 50,
    min: 0,
    max: 100,
    /** The most that rewards can add to the metric in one run. */
    assistanceCapPerRun: 12,
    /** Deliberate actions tuning */
    votingFlowCompletedReward: 2,
    queueDisruptionPenalty: 2,
    queueDisruptionThreshold: 3,
  },

  /**
   * Procedural polling-unit cases (wrong polling unit, fingerprint fallback, ...). Ordinary voting stays
   * the norm: these are rolled rarely, one at a time, with cooldowns. Rates live here, never in NPC code.
   */
  scenarios: {
    enabled: true,
    /** Quiet period after the opening before the first case can be rolled. */
    openingQuietSeconds: 45,
    /** Seconds between rolls (drawn from this range). */
    rollIntervalSeconds: [18, 32] as const,
    /** Chance that a roll starts a case at all. */
    triggerProbability: 0.4,
    /** Minimum gap between the starts of any two cases. */
    globalCooldownSeconds: 60,
    /** Minimum gap between two cases of the same category. */
    categoryCooldownSeconds: 150,
    /** A chosen case waits this long for a suitable voter to appear, then is dropped. */
    armTimeoutSeconds: 45,
    /** Chance that the facial-recognition fallback also fails and the official declines the voter. */
    fallbackFailureProbability: 0.15,
    /** Per-case tuning: relative weight, limit per run, cooldown for that case, small civic reward, seconds to wait for help. */
    cases: {
      wrong_polling_unit: { weight: 3, perRun: 2, cooldownSeconds: 180, civicDelta: 2, waitSeconds: 40 },
      queue_signage_confusion: { weight: 4, perRun: 2, cooldownSeconds: 150, civicDelta: 1, waitSeconds: 35 },
      priority_assistance: { weight: 3, perRun: 2, cooldownSeconds: 180, civicDelta: 2, waitSeconds: 40 },
      fingerprint_fallback: { weight: 3, perRun: 2, cooldownSeconds: 180, civicDelta: 1, waitSeconds: 14 },
      spoiled_ballot: { weight: 2, perRun: 1, cooldownSeconds: 240, civicDelta: 2, waitSeconds: 16 },
      phone_in_cubicle: { weight: 2, perRun: 1, cooldownSeconds: 240, civicDelta: 1, waitSeconds: 14 },
      /** Equipment trouble is the rarest case. */
      bvas_malfunction: { weight: 1, perRun: 1, cooldownSeconds: 300, civicDelta: 0, waitSeconds: 14 },
    },
  },

  tutorial: {
    /** Metres actually walked (collisions don't count) to finish the movement step. */
    moveDistance: 4,
    /** Total radians of camera rotation to finish the look step (about 40 degrees). */
    lookRadians: 0.7,
    /** Seconds on one step before its hint appears. A hint never advances anything. */
    hintDelaySeconds: 10,
    /** Metres within which an interaction point can be used. */
    interactionRadius: 2.2,
  },

  loop: {
    /**
     * Max seconds simulated in one frame. Prevents huge jumps after the tab
     * was hidden or the device stalled.
     */
    maxDeltaSeconds: 0.1,
  },

  world: {
    groundSize: 60,
  },
} as const;

export type GameConfig = typeof config;

export interface FictionalParty {
  readonly id: string;
  readonly name: string;
  readonly acronym: string;
  readonly symbol: string;
  /** A plain geometric glyph shown beside the name so options differ by more than colour. */
  readonly mark: string;
  readonly color: string;
}

export interface BallotConfig {
  readonly electionTitle: string;
  readonly paperTitle: string;
  readonly serialPrefix: string;
  readonly parties: readonly FictionalParty[];
}
