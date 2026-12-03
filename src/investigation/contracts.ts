/**
 * Investigation, evidence and scenario contracts (Prompt 36). Types only, plus a few constants.
 *
 * Decisions and ownership live in `docs/adr/0001-investigation-scenario-contracts.md`. In short:
 * - Authored content (`InvestigationContent`) is static data, validated by `validateInvestigationContent`.
 * - Hidden truth (which variant is running, who is a fictional antagonist, which claims are true) lives only in
 *   `ScenarioVariantDef` / `ScenarioState`. The player-facing read model (`JournalView`, see `journal.ts`) is built
 *   from discovered records and never carries those fields. A client-only game cannot keep this secret from
 *   developer tools; the rule is that production UI and logs never show it.
 * - Everything is fictional and abstract. A variant changes broad fictional conditions (e.g. "a disruption is
 *   expected near close" vs "around midday"); it never describes methods, routes or real security weaknesses.
 *
 * Naming: "scenario" already names the procedural polling-unit cases in `src/election/scenarios/`. Here it is always
 * the *investigation* scenario (`ScenarioVariantDef`, `ScenarioState`). The two never share IDs or state.
 */

// ---------------------------------------------------------------------------------------------------------------
// IDs
// ---------------------------------------------------------------------------------------------------------------

/**
 * All authored IDs are lower snake case and start with a letter. They are stable across builds once shipped,
 * because saves and event IDs refer to them.
 */
export const CONTENT_ID_PATTERN = /^[a-z][a-z0-9_]*$/;

/**
 * Logical NPC ids are run-scoped, not authored: the roster issues `npc:<run seed>:<n>` (Prompt 37) and authored
 * fixtures use plain content ids. Both forms pass; whitespace, quotes and markup never do.
 */
export const NPC_ID_PATTERN = /^[a-z0-9][a-z0-9_:.-]{0,95}$/;

/**
 * Logical, run-scoped NPC identity. Independent of the mesh/pool id (`civ_04`, `civ_17`): a pooled body can be
 * reused for a different logical NPC and one logical NPC can leave and return in a different body. Prompt 37 maps
 * them; nothing in this module refers to pool ids.
 */
export type NpcId = string;
export type RoleId = string;
export type PersonalityId = string;
export type ScheduleId = string;
export type ClaimId = string;
export type KnowledgeId = string;
export type IndependenceGroupId = string;
export type VariantId = string;
export type MissionId = string;
export type ObjectiveId = string;
export type DialogueId = string;
export type DialogueNodeId = string;
export type ChoiceId = string;
/** Localization key. Content keys are checked by the validator when a key lookup is supplied. */
export type TextKey = string;

// ---------------------------------------------------------------------------------------------------------------
// NPC identity (not hidden) vs scenario assignment (hidden)
// ---------------------------------------------------------------------------------------------------------------

/**
 * What any system may know about an NPC. Role, personality and schedule are independent of each other and of
 * appearance; nothing here says whether the NPC knows anything or is a fictional antagonist.
 */
export interface NpcProfile {
  readonly id: NpcId;
  readonly roleId: RoleId;
  readonly personalityId: PersonalityId;
  readonly scheduleId: ScheduleId;
}

/** Hidden. Fictional, abstract role in the story; never derived from appearance, role or personality. */
export type Allegiance = 'civilian' | 'fictional_antagonist';

/** Hidden, per variant: who is what and who knows what. Seeded assignment arrives in Prompt 41. */
export interface NpcAssignment {
  readonly npcId: NpcId;
  readonly allegiance: Allegiance;
  readonly knowledgeIds: readonly KnowledgeId[];
}

/**
 * Whether an NPC can be talked to right now. Owned by population/routines (Prompt 37); consumed by dialogue and
 * missions. `busy`/`private` defer (a short acknowledgement); `away` may return; `gone` will not return this run.
 */
export type NpcAvailability = 'available' | 'busy' | 'private' | 'away' | 'gone';

/**
 * How busy the line at this polling unit is, as a coarse visible context (Prompt 39). Used only to pick a fitting
 * casual line; it never changes queue order, capacity or voter lifecycles.
 */
export type QueueState = 'quiet' | 'steady' | 'long' | 'closed';

// ---------------------------------------------------------------------------------------------------------------
// Claims, knowledge and evidence
// ---------------------------------------------------------------------------------------------------------------

/**
 * - observation: something that happened and was seen. Durable: a scenario revision never invalidates it.
 * - prediction: an interpretation about the future. Revision-scoped: a revision can make it outdated.
 */
export type ClaimKind = 'observation' | 'prediction';

export interface ClaimDef {
  readonly id: ClaimId;
  readonly kind: ClaimKind;
  readonly textKey: TextKey;
  /** Claims that cannot both be true. Used for "disputed" (Prompt 40). */
  readonly contradicts?: readonly ClaimId[];
  /**
   * The claim's own wording says that something changed (e.g. "plans changed"), so hearing it is grounds to see a
   * revision even when the player holds no earlier account it contradicts (Hard disclosure, Prompts 43-44).
   */
  readonly revealsRevision?: boolean;
}

/** How the source came to hold the claim. Only firsthand knowledge can corroborate. */
export type KnowledgeAccess = 'firsthand' | 'hearsay' | 'belief';

/** A piece of knowledge a source can hold about a claim. Holding it is assigned per variant. */
export interface KnowledgeDef {
  readonly id: KnowledgeId;
  readonly claimId: ClaimId;
  readonly access: KnowledgeAccess;
  /**
   * Sources sharing a group are one source for corroboration (e.g. a vendor and the customer she told). Hearsay
   * carries the group of the person it came from, so an echo can never corroborate its origin.
   */
  readonly independenceGroupId: IndependenceGroupId;
}

/**
 * Internal status. `unverified`: one source. `corroborated`: >= 2 independent firsthand sources. `disputed`: a
 * contradicting claim is also on record. `outdated`: a prediction from an earlier scenario revision. `disproven`:
 * authoritative in-game state contradicts it. "Unknown" is the absence of a record.
 */
export type EvidenceStatus = 'unverified' | 'corroborated' | 'disputed' | 'outdated' | 'disproven';
export const EVIDENCE_STATUSES: readonly EvidenceStatus[] = ['unverified', 'corroborated', 'disputed', 'outdated', 'disproven'];

/** One discovery: a source told (or showed) the player a claim. Created once per (source, knowledge). */
export interface EvidenceRecord {
  readonly id: string;
  readonly claimId: ClaimId;
  readonly knowledgeId: KnowledgeId;
  readonly sourceNpcId: NpcId;
  readonly independenceGroupId: IndependenceGroupId;
  readonly access: KnowledgeAccess;
  /** Election-clock elapsed seconds at acquisition. */
  readonly acquiredAtSeconds: number;
  /** Scenario revision the claim applies to; null for durable observations. */
  readonly applicableRevision: number | null;
  readonly status: EvidenceStatus;
}

// ---------------------------------------------------------------------------------------------------------------
// Scenario variants and state (hidden)
// ---------------------------------------------------------------------------------------------------------------

/** `benign` variants have no threat: nothing to prevent, and the player is never punished for "failing" to. */
export type ThreatLevel = 'credible' | 'benign';

export interface ScenarioVariantDef {
  readonly id: VariantId;
  readonly threat: ThreatLevel;
  /** Set on a revision variant: the only variant it may replace. Revisions are authored, never generated. */
  readonly revisionOf?: VariantId;
  /** Hidden truth for every authored claim. */
  readonly truth: Readonly<Record<ClaimId, boolean>>;
  readonly assignments: readonly NpcAssignment[];
  /** On revision: objectives that stop applying (marked superseded unless already resolved/expired). */
  readonly supersedes?: readonly ObjectiveId[];
  /** On revision: recovery objectives that become available. Required when `supersedes` names an essential one. */
  readonly opens?: readonly ObjectiveId[];
}

export interface ScenarioState {
  readonly seed: string;
  readonly variantId: VariantId;
  /** 0 for the starting variant; +1 per committed revision. */
  readonly revision: number;
  readonly revisionCount: number;
  readonly lastRevisionAtSeconds: number | null;
}

// ---------------------------------------------------------------------------------------------------------------
// Missions and objectives
// ---------------------------------------------------------------------------------------------------------------

export type ObjectiveStatus = 'locked' | 'available' | 'active' | 'partial' | 'resolved' | 'expired' | 'superseded';
export const OBJECTIVE_STATUSES: readonly ObjectiveStatus[] = ['locked', 'available', 'active', 'partial', 'resolved', 'expired', 'superseded'];
/** No transition leaves these, except the explicit revision rule (`active`/`available` -> `superseded`). */
export const TERMINAL_OBJECTIVE_STATUSES: readonly ObjectiveStatus[] = ['partial', 'resolved', 'expired', 'superseded'];

export type ObjectiveRequirement =
  | { readonly kind: 'discover_claim'; readonly claimId: ClaimId }
  | { readonly kind: 'corroborate_claim'; readonly claimId: ClaimId }
  /** Tell an NPC of this role (e.g. an official). The official decides what to do; the player only reports. */
  | { readonly kind: 'report_claim'; readonly claimId: ClaimId; readonly toRoleId: RoleId };

/** What happens when no source for the objective's claim can still be reached. */
export type SourceUnavailableOutcome = 'partial' | 'expire' | 'fallback';

export interface ObjectiveDef {
  readonly id: ObjectiveId;
  readonly textKey: TextKey;
  readonly requirement: ObjectiveRequirement;
  /** All must be resolved (or partial) first. Must form a DAG. */
  readonly prerequisites: readonly ObjectiveId[];
  /** Starts locked even with prerequisites met (opened by a revision or a later event). */
  readonly startsLocked?: boolean;
  /** Fictional minutes since midnight (same unit as the election clock milestones). */
  readonly window?: { readonly opensAtMinutes?: number; readonly closesAtMinutes?: number };
  /** Essential objectives must never soft-lock: >= 2 independent sources, or a graceful unavailable outcome. */
  readonly essential: boolean;
  readonly onSourceUnavailable: SourceUnavailableOutcome;
  /** Required when `onSourceUnavailable` is `fallback`. */
  readonly fallbackObjectiveId?: ObjectiveId;
}

/**
 * An authored, in-world description of where a lead can be found, e.g. "someone who sells near the gate". It
 * names the source's visible ROLE, never a person, an appearance or an allegiance. Shown to the player only
 * while its objective is available or active. The validator proves it can be satisfied in every variant where
 * its claim is true, so a clue never points at nobody.
 */
export interface ClueDef {
  readonly id: string;
  readonly objectiveId: ObjectiveId;
  /** Must equal the objective's claim. */
  readonly claimId: ClaimId;
  readonly textKey: TextKey;
  /** Visible role of the people who can hold the claim (roles are public; knowledge and allegiance are not). */
  readonly sourceRoleId: RoleId;
}

/** Derived from its objectives; never stored. */
export type MissionStatus = 'locked' | 'in_progress' | 'complete' | 'partial' | 'failed';

export interface MissionDef {
  readonly id: MissionId;
  readonly kind: 'primary' | 'optional';
  readonly titleKey: TextKey;
  readonly objectives: readonly ObjectiveDef[];
}

// ---------------------------------------------------------------------------------------------------------------
// Dialogue
// ---------------------------------------------------------------------------------------------------------------

/**
 * Semantic intent of a choice. Greeting, small talk and general polling questions are cover-safe: they can never
 * carry a cover effect, whoever the NPC is (enforced by the validator).
 */
export type TopicIntent = 'greeting' | 'small_talk' | 'general_inquiry' | 'investigation' | 'sensitive_disclosure';
export const COVER_SAFE_INTENTS: readonly TopicIntent[] = ['greeting', 'small_talk', 'general_inquiry'];

export const DIALOGUE_EXIT = 'exit' as const;
export const MAX_CHOICES_PER_NODE = 4;

/** Declarative only. No arbitrary code in content. */
export type DialogueCondition =
  | { readonly kind: 'npc_knows'; readonly knowledgeId: KnowledgeId }
  | { readonly kind: 'evidence_at_least'; readonly claimId: ClaimId; readonly status: 'unverified' | 'corroborated' }
  | { readonly kind: 'objective_is'; readonly objectiveId: ObjectiveId; readonly statuses: readonly ObjectiveStatus[] }
  | { readonly kind: 'trust_at_least'; readonly value: number }
  | { readonly kind: 'clock_after'; readonly minutes: number }
  /** The NPC's (visible, seeded) personality. Never hidden allegiance or knowledge. */
  | { readonly kind: 'personality_is'; readonly personalityIds: readonly PersonalityId[] }
  /** The NPC's visible role (voter, vendor, official, ...). Never hidden allegiance or knowledge. */
  | { readonly kind: 'role_is'; readonly roleIds: readonly RoleId[] }
  /** How busy the line is right now (a coarse, visible context). */
  | { readonly kind: 'queue_is'; readonly states: readonly QueueState[] }
  /** Prior encounters with this same NPC: capped social familiarity (0 = never spoken). */
  | { readonly kind: 'familiarity_at_least'; readonly value: number }
  /** Current crowd mood is this or calmer (calm < concerned < frustrated < anxious < panicked). */
  | { readonly kind: 'mood_at_most'; readonly mood: 'calm' | 'concerned' | 'frustrated' | 'anxious' | 'panicked' }
  /** The player already took this choice with this same NPC (prior conversation). */
  | { readonly kind: 'choice_taken'; readonly choiceId: ChoiceId }
  | { readonly kind: 'not'; readonly condition: DialogueCondition };

/** Applied once per (npc, choice) via deduplicated domain events. */
export type DialogueEffect =
  /** Only takes effect if the NPC actually holds the knowledge in the running variant. */
  | { readonly kind: 'disclose'; readonly knowledgeId: KnowledgeId }
  | { readonly kind: 'trust'; readonly delta: number }
  /** Hidden; only meaningful with a fictional antagonist. Never on a cover-safe intent. */
  | { readonly kind: 'cover_signal'; readonly weight: number }
  | { readonly kind: 'set_objective'; readonly objectiveId: ObjectiveId; readonly status: ObjectiveStatus };

export interface DialogueChoice {
  readonly id: ChoiceId;
  readonly intent: TopicIntent;
  readonly textKey: TextKey;
  readonly conditions?: readonly DialogueCondition[];
  readonly effects?: readonly DialogueEffect[];
  readonly next: DialogueNodeId | typeof DIALOGUE_EXIT;
  /**
   * Where to go instead of `next` when the choice has `disclose` effects and this NPC holds none of that
   * knowledge. A plain in-character "I don't know" node. Using this (not an `npc_knows` condition on the
   * choice) keeps the menu identical for NPCs who know and NPCs who don't.
   */
  readonly withheldNext?: DialogueNodeId;
}

/**
 * One authored way an NPC may phrase a node's line. The first variant whose conditions all hold is shown; the
 * node's `lineKey` is the fallback. Variants change flavour only: the choices stay the same, so speaking to the
 * same person in a different context (or for the second time) can never change what the conversation can do.
 */
export interface DialogueLineVariant {
  readonly textKey: TextKey;
  readonly conditions?: readonly DialogueCondition[];
}

/** Every node needs at least one unconditional choice, so the player can always leave or move on. */
export interface DialogueNode {
  readonly id: DialogueNodeId;
  readonly lineKey: TextKey;
  /** Optional context/personality/role phrasings of `lineKey`, tried in order. Same choices either way. */
  readonly lineVariants?: readonly DialogueLineVariant[];
  readonly choices: readonly DialogueChoice[];
}

export interface DialogueGraph {
  readonly id: DialogueId;
  readonly entryNodeId: DialogueNodeId;
  readonly nodes: readonly DialogueNode[];
}

// ---------------------------------------------------------------------------------------------------------------
// Content bundle
// ---------------------------------------------------------------------------------------------------------------

export interface InvestigationContent {
  readonly npcs: readonly NpcProfile[];
  readonly claims: readonly ClaimDef[];
  readonly knowledge: readonly KnowledgeDef[];
  readonly variants: readonly ScenarioVariantDef[];
  readonly missions: readonly MissionDef[];
  readonly dialogues: readonly DialogueGraph[];
  readonly clues?: readonly ClueDef[];
}

// ---------------------------------------------------------------------------------------------------------------
// Domain events
// ---------------------------------------------------------------------------------------------------------------

interface DomainEventBase {
  /** Deterministic, built from the event's identity (see `domainEventId`), so a replay cannot apply twice. */
  readonly eventId: string;
  readonly atSeconds: number;
  readonly scenarioRevision: number;
}

/**
 * Semantic investigation events. Each owner emits its own on its own `TypedEmitter`; there is no global bus.
 * Consumers deduplicate by `eventId` (`EventDeduper`).
 */
export type InvestigationDomainEvent = DomainEventBase &
  (
    | { readonly type: 'knowledge_disclosed'; readonly npcId: NpcId; readonly knowledgeId: KnowledgeId }
    | { readonly type: 'evidence_recorded'; readonly evidenceId: string; readonly claimId: ClaimId }
    | { readonly type: 'evidence_status_changed'; readonly evidenceId: string; readonly from: EvidenceStatus; readonly to: EvidenceStatus }
    | { readonly type: 'objective_changed'; readonly objectiveId: ObjectiveId; readonly from: ObjectiveStatus; readonly to: ObjectiveStatus }
    | { readonly type: 'scenario_revised'; readonly fromVariantId: VariantId; readonly toVariantId: VariantId; readonly toRevision: number }
    | { readonly type: 'cover_signal'; readonly npcId: NpcId; readonly choiceId: ChoiceId; readonly weight: number }
    | { readonly type: 'npc_availability_changed'; readonly npcId: NpcId; readonly availability: NpcAvailability }
  );

export type InvestigationDomainEventType = InvestigationDomainEvent['type'];

/** Builds a deterministic event id from the event type and the parts that make it unique. */
export function domainEventId(type: InvestigationDomainEventType, ...parts: readonly (string | number)[]): string {
  return [type, ...parts].join(':');
}

// ---------------------------------------------------------------------------------------------------------------
// Terminal outcomes and persistence (shapes only; wired by later prompts)
// ---------------------------------------------------------------------------------------------------------------

/**
 * Release 1 polling-unit endings. Invariants (enforced from Prompt 54 on): exactly one per run, decided once at
 * the count milestone and immutable except the explicit recovery transitions (lost -> recovered_*); `benign`
 * variants can only end `secure`; prevention never grades below the comparable recovery.
 */
export const TERMINAL_OUTCOMES = ['secure', 'prevented', 'contained', 'recovered_cleared', 'recovered_held', 'lost_unresolved'] as const;
export type TerminalOutcome = (typeof TERMINAL_OUTCOMES)[number];

export const INVESTIGATION_SNAPSHOT_VERSION = 1;

/**
 * What the investigation will persist, under an optional `investigation` field of the checkpoint (see ADR). Not
 * saved yet: there is no runtime investigation state until Prompt 40/41. Never contains ballot choice.
 */
export interface InvestigationSnapshotV1 {
  readonly version: 1;
  readonly scenario: ScenarioState;
  /** RNG stream states by stream name (see `rng.ts`). */
  readonly rng: Readonly<Record<string, number>>;
  readonly objectives: Readonly<Record<ObjectiveId, ObjectiveStatus>>;
  readonly evidence: readonly EvidenceRecord[];
  readonly processedEventIds: readonly string[];
  /** Report objectives whose claim was reported while still unverified (Prompt 40). */
  readonly reportedUnverified?: readonly ObjectiveId[];
  /** An official refused a report a revision had made stale (player-known; Hard disclosure, Prompt 43). */
  readonly outdatedReported?: boolean;
}
