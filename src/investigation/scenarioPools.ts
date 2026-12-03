import type { ClaimDef, KnowledgeAccess, ObjectiveDef, ThreatLevel } from './contracts';

/**
 * Authored pools for the seeded investigation scenario generator (Prompt 42).
 *
 * Everything here is fictional and deliberately abstract: some unfamiliar visitors asked people when voting closes,
 * and the open question is what they intended. Two credible variants differ only in a BROAD fictional window ("near
 * the close" vs "around midday"); the benign variant explains the visitors harmlessly. Nothing describes methods,
 * routes, entry points, equipment or real polling-place weaknesses, and nothing is optimised against the player.
 *
 * The generator (ScenarioGenerator.ts) only picks from these pools with isolated seeded streams and then validates
 * the result; it never invents claims, people or text.
 */

// ---------------------------------------------------------------------------------------------------------------
// Claims (same ids and wording in every variant; which are TRUE is the hidden part)
// ---------------------------------------------------------------------------------------------------------------

export const CLAIM_VISITORS = 'claim_visitors_asked_closing';
export const CLAIM_NEAR_CLOSE = 'claim_disruption_near_close';
export const CLAIM_MIDDAY = 'claim_disruption_midday';
export const CLAIM_MEETING = 'claim_visitors_community_meeting';
/**
 * Revision only (Prompt 43): after the investigation was exposed, the visitors changed their plans. A broad fictional
 * statement ("expect it at a different time than first said"), never a method, route or real-world detail.
 */
export const CLAIM_PLANS_CHANGED = 'claim_plans_changed';

export const SCENARIO_CLAIMS: readonly ClaimDef[] = [
  { id: CLAIM_VISITORS, kind: 'observation', textKey: 'inv.claim.visitors_asked_closing' },
  { id: CLAIM_NEAR_CLOSE, kind: 'prediction', textKey: 'inv.claim.disruption_near_close', contradicts: [CLAIM_MIDDAY, CLAIM_MEETING, CLAIM_PLANS_CHANGED] },
  { id: CLAIM_MIDDAY, kind: 'prediction', textKey: 'inv.claim.disruption_midday', contradicts: [CLAIM_NEAR_CLOSE, CLAIM_MEETING, CLAIM_PLANS_CHANGED] },
  // A harmless explanation, observed firsthand: the visitors were arranging a community meeting for after the count.
  { id: CLAIM_MEETING, kind: 'observation', textKey: 'inv.claim.visitors_community_meeting', contradicts: [CLAIM_NEAR_CLOSE, CLAIM_MIDDAY] },
  // A prediction too: it can be learned only after the revision, and it disputes what was first heard. On Hard,
  // learning it is how the player discovers that the earlier account no longer holds.
  // Its wording announces a change, so hearing it reveals the revision on Hard even if the player never heard the
  // original purpose.
  { id: CLAIM_PLANS_CHANGED, kind: 'prediction', textKey: 'inv.claim.plans_changed', contradicts: [CLAIM_NEAR_CLOSE, CLAIM_MIDDAY], revealsRevision: true },
];

// ---------------------------------------------------------------------------------------------------------------
// Cast slots: abstract story positions, bound at run start to people already at the polling unit
// ---------------------------------------------------------------------------------------------------------------

/**
 * - witness_a / witness_b / witness_c: saw the visitors themselves (firsthand, each its own independence group).
 *   witness_c is only cast when witness_b's schedule depends on returning later, so corroboration never hangs on a
 *   return.
 * - echo: repeats what witness_a told them (hearsay, SAME group as witness_a): a lead, never a corroboration.
 * - insider / confirmer: each heard the visitors' intent directly (firsthand, separate groups): the true purpose
 *   claim of the variant. Two of them, because a report only fully resolves on a corroborated claim.
 * - decoy: repeats an unreliable rumour (belief) that contradicts the truth. Misleading, never decisive.
 * - antagonist: an abstract fictional allegiance with no knowledge to give. Credible variants only.
 *
 * Visible roles are the roster's (voter, vendor, local_resident, observer). Eligibility never looks at appearance,
 * personality or anything hidden. Officials are never cast; they are the report recipients.
 */
export type CastSlotId = 'witness_a' | 'witness_b' | 'witness_c' | 'echo' | 'insider' | 'confirmer' | 'decoy' | 'antagonist';

/** Required slots first; the optional echo and decoy last, and only while someone stays uncast. */
export const CAST_SLOT_ORDER: readonly CastSlotId[] = ['witness_a', 'insider', 'confirmer', 'witness_b', 'witness_c', 'antagonist', 'echo', 'decoy'];
export const OPTIONAL_CAST_SLOTS: readonly CastSlotId[] = ['echo', 'decoy'];

/** Roles with a fixed post or home nearby. Only they can carry the first lead, so it is never a passing voter. */
const SETTLED_ROLES = ['vendor', 'local_resident', 'observer'] as const;
const ANY_CIVILIAN = ['voter', 'vendor', 'local_resident', 'observer'] as const;

export interface CastSlotDef {
  readonly id: CastSlotId;
  readonly eligibleRoles: readonly string[];
  /** Schedule presets this slot may get (picked on the `source_schedule` stream). */
  readonly schedules: readonly SchedulePresetId[];
}

export const CAST_SLOTS: Readonly<Record<CastSlotId, CastSlotDef>> = {
  witness_a: { id: 'witness_a', eligibleRoles: SETTLED_ROLES, schedules: ['stays_all_day'] },
  insider: { id: 'insider', eligibleRoles: ANY_CIVILIAN, schedules: ['stays_all_day'] },
  confirmer: { id: 'confirmer', eligibleRoles: ANY_CIVILIAN, schedules: ['stays_all_day'] },
  witness_b: { id: 'witness_b', eligibleRoles: ANY_CIVILIAN, schedules: ['stays_all_day', 'steps_out_midmorning', 'steps_out_late_morning'] },
  witness_c: { id: 'witness_c', eligibleRoles: ANY_CIVILIAN, schedules: ['stays_all_day'] },
  echo: { id: 'echo', eligibleRoles: ['voter'], schedules: ['stays_all_day', 'steps_out_midmorning', 'natural'] },
  decoy: { id: 'decoy', eligibleRoles: ANY_CIVILIAN, schedules: ['natural', 'stays_all_day', 'steps_out_midmorning'] },
  antagonist: { id: 'antagonist', eligibleRoles: ANY_CIVILIAN, schedules: ['stays_all_day', 'natural'] },
};

// ---------------------------------------------------------------------------------------------------------------
// Schedules: applied through the population's existing post-vote intention API (Prompt 41), never a parallel one
// ---------------------------------------------------------------------------------------------------------------

export type SchedulePresetId = 'stays_all_day' | 'steps_out_midmorning' | 'steps_out_late_morning' | 'natural';

export interface SchedulePreset {
  readonly id: SchedulePresetId;
  /** `natural`: no override; the person's seeded Prompt 41 intention applies (unknown in advance). */
  readonly intention: 'long_stay' | 'leave_and_return' | 'natural';
  /** leave_and_return: fictional seconds after the ballot deposit before stepping out. */
  readonly dwellSeconds?: number;
  /** leave_and_return: fictional elapsed seconds (since the clock started) of the planned return. */
  readonly returnAtSeconds?: number;
}

export const SCHEDULE_PRESETS: Readonly<Record<SchedulePresetId, SchedulePreset>> = {
  stays_all_day: { id: 'stays_all_day', intention: 'long_stay' },
  steps_out_midmorning: { id: 'steps_out_midmorning', intention: 'leave_and_return', dwellSeconds: 600, returnAtSeconds: 7200 },
  steps_out_late_morning: { id: 'steps_out_late_morning', intention: 'leave_and_return', dwellSeconds: 1200, returnAtSeconds: 9000 },
  natural: { id: 'natural', intention: 'natural' },
};

// ---------------------------------------------------------------------------------------------------------------
// Variants
// ---------------------------------------------------------------------------------------------------------------

export type VariantTemplateId = 'concern_near_close' | 'concern_midday' | 'benign_meeting';
export const VARIANT_TEMPLATE_IDS: readonly VariantTemplateId[] = ['concern_near_close', 'concern_midday', 'benign_meeting'];

export interface VariantTemplate {
  readonly id: VariantTemplateId;
  readonly threat: ThreatLevel;
  readonly weight: number;
  /** The true purpose claim (what the insider heard). */
  readonly purposeClaim: string;
  /** Unreliable rumours the decoy may repeat (all false in this variant). */
  readonly decoyClaims: readonly string[];
  /** The report deadline, fictional minutes since midnight (broad window, not an operational time). */
  readonly reportClosesAtMinutes: number;
  /**
   * Credible variants only: the one authored revision (Prompt 43). After it, the recovery report closes at
   * `reportClosesAtMinutes`, and no revision starts after `latestAtMinutes`, so recovery always keeps at least an hour.
   */
  readonly revision?: { readonly reportClosesAtMinutes: number; readonly latestAtMinutes: number };
}

export const VARIANT_TEMPLATES: Readonly<Record<VariantTemplateId, VariantTemplate>> = {
  concern_near_close: {
    id: 'concern_near_close',
    threat: 'credible',
    weight: 4,
    purposeClaim: CLAIM_NEAR_CLOSE,
    decoyClaims: [CLAIM_MIDDAY],
    reportClosesAtMinutes: 14 * 60,
    revision: { reportClosesAtMinutes: 14 * 60 + 25, latestAtMinutes: 13 * 60 + 25 },
  },
  concern_midday: {
    id: 'concern_midday',
    threat: 'credible',
    weight: 3,
    purposeClaim: CLAIM_MIDDAY,
    decoyClaims: [CLAIM_NEAR_CLOSE],
    reportClosesAtMinutes: 12 * 60 + 15,
    revision: { reportClosesAtMinutes: 13 * 60, latestAtMinutes: 12 * 60 },
  },
  // No threat: nothing to prevent, the same objectives (the player can still verify and inform the official), and
  // an unreliable rumour of trouble to tell apart from the observed explanation.
  benign_meeting: {
    id: 'benign_meeting',
    threat: 'benign',
    weight: 3,
    purposeClaim: CLAIM_MEETING,
    decoyClaims: [CLAIM_NEAR_CLOSE, CLAIM_MIDDAY],
    reportClosesAtMinutes: 14 * 60,
  },
};

/** Which knowledge each slot holds. `purpose` / `decoy` resolve to the variant's claims. */
export const SLOT_KNOWLEDGE: Readonly<Record<CastSlotId, { readonly claim: 'visitors' | 'purpose' | 'decoy' | null; readonly access: KnowledgeAccess; readonly groupOf?: CastSlotId }>> = {
  witness_a: { claim: 'visitors', access: 'firsthand' },
  witness_b: { claim: 'visitors', access: 'firsthand' },
  witness_c: { claim: 'visitors', access: 'firsthand' },
  echo: { claim: 'visitors', access: 'hearsay', groupOf: 'witness_a' },
  insider: { claim: 'purpose', access: 'firsthand' },
  confirmer: { claim: 'purpose', access: 'firsthand' },
  decoy: { claim: 'decoy', access: 'belief' },
  antagonist: { claim: null, access: 'belief' },
};

/**
 * Revision knowledge (Prompt 43): in the revised variant the insider and the confirmer, who heard the visitors'
 * intent directly, now hold the changed plans instead (firsthand, their own groups), so the recovery claim can be
 * corroborated by two reliable, independent people who stay all day. Everyone else keeps exactly what they held:
 * what was SEEN does not change.
 */
export const REVISION_SLOTS: readonly CastSlotId[] = ['insider', 'confirmer'];

/** The id of a template's one authored revision variant. */
export function revisionVariantId(templateId: VariantTemplateId): string {
  return `${templateId}_revised`;
}

/** The starting template a (possibly revised) variant id belongs to, or null. */
export function baseTemplateOf(variantId: string): VariantTemplateId | null {
  const base = variantId.endsWith('_revised') ? variantId.slice(0, -'_revised'.length) : variantId;
  return (VARIANT_TEMPLATE_IDS as readonly string[]).includes(base) ? (base as VariantTemplateId) : null;
}

// ---------------------------------------------------------------------------------------------------------------
// Mission (identical ids and wording in every variant, so the journal never reveals which variant runs)
// ---------------------------------------------------------------------------------------------------------------

export const SCENARIO_MISSION_ID = 'mission_uncertain_concern';
export const OBJ_HEAR = 'obj_hear_concern';
export const OBJ_CORROBORATE = 'obj_corroborate_visitors';
export const OBJ_PURPOSE = 'obj_learn_purpose';
export const OBJ_REPORT = 'obj_report_findings';
/** Recovery objectives, opened only by the revision (Prompt 43). Locked and invisible otherwise. */
export const OBJ_RECHECK = 'obj_recheck_plans';
export const OBJ_REPORT_REVISED = 'obj_report_revised';
/** What a revision makes stop applying: the purpose lead and the report built on it. Seen facts are kept. */
export const REVISION_SUPERSEDES: readonly string[] = [OBJ_PURPOSE, OBJ_REPORT];

/** The report recipient role (any polling official on duty). Officials decide what to do; the player only reports. */
export const REPORT_ROLE = 'official';

export function scenarioObjectives(template: VariantTemplate): ObjectiveDef[] {
  return [
    { id: OBJ_HEAR, textKey: 'inv.obj.hear_concern', requirement: { kind: 'discover_claim', claimId: CLAIM_VISITORS }, prerequisites: [], essential: true, onSourceUnavailable: 'expire' },
    {
      id: OBJ_CORROBORATE,
      textKey: 'inv.obj.corroborate_visitors',
      requirement: { kind: 'corroborate_claim', claimId: CLAIM_VISITORS },
      prerequisites: [OBJ_HEAR],
      essential: true,
      onSourceUnavailable: 'partial',
    },
    {
      id: OBJ_PURPOSE,
      textKey: 'inv.obj.learn_purpose',
      requirement: { kind: 'discover_claim', claimId: template.purposeClaim },
      prerequisites: [OBJ_HEAR],
      essential: true,
      onSourceUnavailable: 'partial',
    },
    {
      id: OBJ_REPORT,
      textKey: 'inv.obj.report_findings',
      requirement: { kind: 'report_claim', claimId: template.purposeClaim, toRoleId: REPORT_ROLE },
      prerequisites: [OBJ_CORROBORATE, OBJ_PURPOSE],
      window: { closesAtMinutes: template.reportClosesAtMinutes },
      essential: true,
      onSourceUnavailable: 'partial',
    },
    // Recovery path (credible variants only, so no variant carries an objective nothing can open). Both start locked:
    // the journal never lists them unless the revision actually happens.
    ...(template.revision
      ? [
          {
            id: OBJ_RECHECK,
            textKey: 'inv.obj.recheck_plans',
            requirement: { kind: 'discover_claim', claimId: CLAIM_PLANS_CHANGED },
            prerequisites: [],
            startsLocked: true,
            essential: true,
            onSourceUnavailable: 'partial',
          } satisfies ObjectiveDef,
          {
            id: OBJ_REPORT_REVISED,
            textKey: 'inv.obj.report_revised',
            requirement: { kind: 'report_claim', claimId: CLAIM_PLANS_CHANGED, toRoleId: REPORT_ROLE },
            prerequisites: [OBJ_RECHECK],
            window: { closesAtMinutes: template.revision.reportClosesAtMinutes },
            essential: true,
            onSourceUnavailable: 'partial',
          } satisfies ObjectiveDef,
        ]
      : []),
  ];
}

// ---------------------------------------------------------------------------------------------------------------
// Clue wording: an in-world description of WHERE a lead is, by visible role and routine only
// ---------------------------------------------------------------------------------------------------------------

export type ClueKind = 'visitors' | 'purpose' | 'revised';
export const CLUE_TEXT_POOLS: Readonly<Record<ClueKind, Readonly<Record<string, readonly string[]>>>> = {
  visitors: {
    vendor: ['inv.clue.visitors.vendor.1', 'inv.clue.visitors.vendor.2'],
    local_resident: ['inv.clue.visitors.local_resident.1', 'inv.clue.visitors.local_resident.2'],
    observer: ['inv.clue.visitors.observer.1', 'inv.clue.visitors.observer.2'],
    voter: ['inv.clue.visitors.voter.1', 'inv.clue.visitors.voter.2'],
  },
  purpose: {
    vendor: ['inv.clue.purpose.vendor.1', 'inv.clue.purpose.vendor.2'],
    local_resident: ['inv.clue.purpose.local_resident.1', 'inv.clue.purpose.local_resident.2'],
    observer: ['inv.clue.purpose.observer.1', 'inv.clue.purpose.observer.2'],
    voter: ['inv.clue.purpose.voter.1', 'inv.clue.purpose.voter.2'],
  },
  // The new lead after a revision: people who heard the visitors directly may know what changed.
  revised: {
    vendor: ['inv.clue.revised.vendor.1', 'inv.clue.revised.vendor.2'],
    local_resident: ['inv.clue.revised.local_resident.1', 'inv.clue.revised.local_resident.2'],
    observer: ['inv.clue.revised.observer.1', 'inv.clue.revised.observer.2'],
    voter: ['inv.clue.revised.voter.1', 'inv.clue.revised.voter.2'],
  },
};

export const SCENARIO_MISSION_TITLE_KEY = 'inv.mission.uncertain_concern';
