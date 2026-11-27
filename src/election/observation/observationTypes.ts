import type { TranslationKey } from '../../core/i18n/translations';
import type { CivilianState, Point2 } from '../../npc/Civilian';
import type { ChatterItem } from '../../npc/chatterData';

/**
 * The kinds of trouble a player can learn to notice at the polling unit. A category is a *kind of
 * issue*; the definitions below say how each one shows up. Only categories with a real source in the
 * game have a definition. `misinformation_talk` and `suspicious_loitering` are reserved: the systems
 * that produce them (rumours, suspicious activity) register their own definitions when they exist.
 */
export const OBSERVATION_CATEGORIES = [
  'queue_pressure',
  'distressed_voter',
  'blocked_access',
  'unusual_crowd',
  'misinformation_talk',
  'unattended_problem',
  'suspicious_loitering',
] as const;
export type ObservationCategory = (typeof OBSERVATION_CATEGORIES)[number];

/** A person as observation sees them: where they stand and what they are doing. Nothing more. */
export interface ObservedPerson {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly state: CivilianState;
  /** Seconds they have been held up by someone or something in their way. */
  readonly blockedSeconds: number;
}

/** Someone who still needs help. `civilianId` is null for the fixed figures, who are not part of the crowd. */
export interface ObservedHelpRequest {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  readonly civilianId: string | null;
}

/**
 * Everything observation may read, as plain data. The game builds this from the real systems; tests
 * build it by hand. Observation never reaches into the queue, the population or the scenarios itself.
 */
export interface ObservationWorld {
  readonly queue: {
    /** People waiting in the line. */
    readonly length: number;
    readonly capacity: number;
    readonly closed: boolean;
    /** The line cannot move (e.g. the device is down). */
    readonly held: boolean;
    /** Where the back of the line is. */
    readonly tail: Point2;
  };
  readonly people: readonly ObservedPerson[];
  readonly needingHelp: readonly ObservedHelpRequest[];
  readonly deviceFault: boolean;
  readonly places: { readonly gate: Point2; readonly desk: Point2; readonly queueStart: Point2 };
}

/** Thresholds for what counts as a situation. Tuning, not code: see `config.observation`. */
export interface ObservationTuning {
  /** Seconds between looks at the world (observation is not per-frame work). */
  readonly scanIntervalSeconds: number;
  /** A situation must persist this long before it can be noticed, so a passing blip is never a cue. */
  readonly startDelaySeconds: number;
  /** A situation that stops being true is forgotten after this long (so it can be noticed again later). */
  readonly endGraceSeconds: number;
  /** A line of at least this many people is "pressure"; a held line counts from 2. */
  readonly queuePressureLength: number;
  /** This many people standing close together is an unusual crowd. */
  readonly crowdSize: number;
  readonly crowdRadius: number;
  /** Seconds a person must have been held up before it counts as a blockage. */
  readonly blockedSeconds: number;
  /** Metres within which a nearby person may speak up about a situation. */
  readonly clueRadius: number;
  /** Seconds between two spoken clues. */
  readonly clueGapSeconds: number;
  /** Seconds between two "you notice..." lines, however many situations there are. */
  readonly minLineGapSeconds: number;
  /** Metres within which a strong marker is drawn over a situation (Easy). */
  readonly strongMarkerRange: number;
  /** Seconds a brief marker stays after a situation is noticed (Medium). */
  readonly briefMarkerSeconds: number;
  /** Most markers on screen at once. */
  readonly maxMarkers: number;
}

export interface ObservedSituation {
  /** Stable while the situation lasts, so it is noticed once and not again until it has ended. */
  readonly id: string;
  readonly definitionId: string;
  readonly category: ObservationCategory;
  readonly x: number;
  readonly z: number;
  /** 0..1, how serious it looks. */
  readonly severity: number;
  /** The person at the centre of it, if there is one (they are the natural one to speak up). */
  readonly civilianId: string | null;
}

/** A reusable description of one thing worth noticing. Add one to teach observation a new kind of issue. */
export interface ObservationDefinition {
  readonly id: string;
  readonly category: ObservationCategory;
  /** Pushes every instance that is true right now into `out`. Must not allocate per call beyond that. */
  detect(world: ObservationWorld, tuning: ObservationTuning, out: ObservedSituation[]): void;
  /** The "you notice..." line (shown on Easy and Medium only). */
  readonly noticeKey: TranslationKey;
  /** Things someone nearby might say about it. This is the in-world cue every difficulty gets. */
  readonly clues: readonly ChatterItem[];
  /** False when the situation already has a floating marker of its own (e.g. people who need help). */
  readonly marker: boolean;
  /** Multiplier on how far away it can be noticed (big things carry further). Default 1. */
  readonly rangeScale?: number;
}

/** How loud the cues are, from the difficulty profile. Read live, so it is always the current level. */
export interface ObservationCues {
  /** Metres within which a situation can be noticed. */
  readonly noticeRadius: number;
  /** Seconds the player must keep it in view to notice it. */
  readonly dwellSeconds: number;
  /** How wide the player's view is, either side of straight ahead. */
  readonly coneHalfAngleDegrees: number;
  /** 'strong': a marker whenever it is near. 'brief': a short marker once noticed. 'none': in-world clues only. */
  readonly marker: 'strong' | 'brief' | 'none';
  /** Whether noticing something also shows a short line. */
  readonly contextLine: boolean;
}

export interface ObservationMarker {
  readonly id: string;
  readonly category: ObservationCategory;
  readonly x: number;
  readonly z: number;
  /** 0..1: 1 is fully drawn, fading to 0. */
  readonly strength: number;
}

export interface NoticedEvent {
  readonly situationId: string;
  readonly definitionId: string;
  readonly category: ObservationCategory;
  readonly x: number;
  readonly z: number;
  readonly severity: number;
  /** The line to show, or null when this difficulty shows none or one was shown too recently. */
  readonly line: TranslationKey | null;
}

export interface ObservationSnapshotSituation {
  readonly id: string;
  readonly category: ObservationCategory;
  readonly active: boolean;
  readonly noticed: boolean;
  readonly x: number;
  readonly z: number;
  readonly severity: number;
}

export interface ObservationSnapshot {
  readonly situations: readonly ObservationSnapshotSituation[];
  /** Categories the player has noticed at least once this run. */
  readonly noticedCategories: readonly ObservationCategory[];
}
