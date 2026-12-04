import type { ClueDef, InvestigationContent, KnowledgeDef, NpcAssignment, NpcProfile, ScenarioState, ScenarioVariantDef } from './contracts';
import { RunRng, type RngStream } from './rng';
import {
  CAST_SLOT_ORDER,
  CAST_SLOTS,
  OPTIONAL_CAST_SLOTS,
  CLAIM_PLANS_CHANGED,
  CLAIM_VISITORS,
  CLUE_TEXT_POOLS,
  OBJ_CORROBORATE,
  OBJ_HEAR,
  OBJ_PURPOSE,
  OBJ_RECHECK,
  OBJ_REPORT,
  OBJ_REPORT_REVISED,
  REVISION_SLOTS,
  REVISION_SUPERSEDES,
  REPORT_ROLE,
  SCENARIO_CLAIMS,
  SCENARIO_MISSION_ID,
  SCENARIO_MISSION_TITLE_KEY,
  SCHEDULE_PRESETS,
  SLOT_KNOWLEDGE,
  VARIANT_TEMPLATE_IDS,
  VARIANT_TEMPLATES,
  revisionVariantId,
  scenarioObjectives,
  type CastSlotId,
  type ClueKind,
  type SchedulePresetId,
  type VariantTemplate,
  type VariantTemplateId,
} from './scenarioPools';
import { validateInvestigationContent, type ValidateOptions } from './validateInvestigation';

/**
 * Seeded investigation scenario generator (Prompt 42).
 *
 * Pure: (seed, the people already at the polling unit, options) -> one validated scenario, or a list of problems.
 * It picks only from the authored pools in `scenarioPools.ts`, on isolated streams of `RunRng(seed)`:
 *   scenario_variant -> which variant; npc_assignment -> who fills each cast slot; source_schedule -> when each cast
 *   member is around; clue_text -> the wording of each clue. Nothing else (ambient animation, arrival jitter, dialogue
 *   flavour) can shift these draws, and the same seed with the same people always gives the same scenario.
 *
 * Every candidate is checked for structure (`validateInvestigationContent`) and for solvability/timing
 * (`checkScenarioSolvability`). A rejected attempt draws again from the same streams (still deterministic), up to
 * `maxAttempts`. The generator never touches the game: applying schedules is the session's job.
 */

/** Seeds are short, lower-case and safe to show, copy and store. */
export const RUN_SEED_PATTERN = /^[a-z0-9][a-z0-9-]{0,31}$/;

export function isValidRunSeed(seed: unknown): seed is string {
  return typeof seed === 'string' && RUN_SEED_PATTERN.test(seed);
}

/** Normalises typed input to a valid seed, or null. */
export function normaliseRunSeed(input: string): string | null {
  const s = input.trim().toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 32);
  return isValidRunSeed(s) ? s : null;
}

/** A fresh seed for a new run. The seed is the root of story randomness; picking it is the only unseeded draw. */
export function newRunSeed(random: () => number = Math.random): string {
  let s = '';
  while (s.length < 8) s += Math.floor(random() * 36).toString(36);
  return s;
}

export function isVariantTemplateId(id: unknown): id is VariantTemplateId {
  return typeof id === 'string' && (VARIANT_TEMPLATE_IDS as readonly string[]).includes(id);
}

/** A person who can be cast: present in the roster at run start. Only public identity, never hidden state. */
export interface CastCandidate {
  readonly npcId: string;
  readonly bodyId: string;
  readonly roleId: string;
  readonly personalityId: string;
  readonly scheduleId: string;
}

export interface CastBinding {
  readonly slot: CastSlotId;
  readonly npcId: string;
  readonly bodyId: string;
  readonly roleId: string;
  readonly schedule: SchedulePresetId;
  readonly knowledgeIds: readonly string[];
}

export interface ScenarioTiming {
  /** Fictional minutes since midnight when the election clock starts (config `clock.startMinutes`). */
  readonly clockStartMinutes: number;
  /** Fictional minutes since midnight of polls close (the last milestone). */
  readonly closeMinutes: number;
  /** Earliest elapsed second the player is expected to be investigating (after voting). Default 1800. */
  readonly investigationStartSeconds?: number;
  /** A lead must be reliably reachable for at least this long inside its window. Default 1800. */
  readonly minLeadSeconds?: number;
}

export interface GenerateOptions extends ScenarioTiming {
  /** Dev fixture selector: run this variant instead of drawing one. */
  readonly variantId?: VariantTemplateId;
  readonly maxAttempts?: number;
  /** Localization lookup; when given, every text key must exist. */
  readonly hasTextKey?: ValidateOptions['hasTextKey'];
}

export interface GeneratedScenario {
  readonly seed: string;
  readonly templateId: VariantTemplateId;
  readonly threat: VariantTemplate['threat'];
  /** 1-based attempt that passed every check (1 for nearly every seed). */
  readonly attempt: number;
  readonly content: InvestigationContent;
  readonly scenario: ScenarioState;
  readonly cast: readonly CastBinding[];
  readonly officialIds: readonly string[];
  /**
   * The one authored revision for this run (credible variants only; null for the benign variant), with the latest
   * fictional minute it may start. Prevalidated with the rest of the content, never generated at runtime.
   */
  readonly revision: { readonly variantId: string; readonly latestAtMinutes: number } | null;
}

export type ScenarioIssueCode =
  | 'not_enough_people'
  | 'content_invalid'
  | 'no_report_recipient'
  | 'no_reliable_lead'
  | 'no_reliable_corroboration'
  | 'report_unverifiable'
  | 'required_claim_false'
  | 'false_firsthand'
  | 'truth_unknowable'
  | 'antagonist_has_knowledge'
  | 'threat_mismatch'
  | 'duplicate_cast'
  | 'no_playable_window'
  | 'revision_unrecoverable';

export interface ScenarioIssue {
  readonly code: ScenarioIssueCode;
  readonly message: string;
}

export type GenerateResult =
  | { readonly ok: true; readonly scenario: GeneratedScenario }
  | { readonly ok: false; readonly issues: readonly ScenarioIssue[] };

const DEFAULT_ATTEMPTS = 8;

export function generateScenario(
  seed: string,
  candidates: readonly CastCandidate[],
  officials: readonly CastCandidate[],
  options: GenerateOptions,
): GenerateResult {
  if (!isValidRunSeed(seed)) return { ok: false, issues: [{ code: 'not_enough_people', message: `Invalid seed "${seed}"` }] };
  const rng = new RunRng(seed);
  const variantStream = rng.stream('scenario_variant');
  const castStream = rng.stream('npc_assignment');
  const scheduleStream = rng.stream('source_schedule');
  const clueStream = rng.stream('clue_text');
  const maxAttempts = Math.max(1, options.maxAttempts ?? DEFAULT_ATTEMPTS);
  let last: readonly ScenarioIssue[] = [];
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const template = VARIANT_TEMPLATES[options.variantId ?? pickVariant(variantStream)];
    const built = buildScenario(seed, attempt, template, candidates, officials, castStream, scheduleStream, clueStream);
    if ('issues' in built) {
      last = built.issues;
      continue;
    }
    const structural = validateInvestigationContent(built.content, { hasTextKey: options.hasTextKey });
    const issues: ScenarioIssue[] = structural.map((i) => ({ code: 'content_invalid', message: `${i.code} at ${i.path}: ${i.message}` }));
    issues.push(...checkScenarioSolvability(built, options), ...checkRevisionSolvability(built, options));
    if (issues.length === 0) return { ok: true, scenario: built };
    last = issues;
  }
  return { ok: false, issues: last };
}

function pickVariant(stream: RngStream): VariantTemplateId {
  const total = VARIANT_TEMPLATE_IDS.reduce((sum, id) => sum + VARIANT_TEMPLATES[id].weight, 0);
  let r = stream.next() * total;
  for (const id of VARIANT_TEMPLATE_IDS) {
    r -= VARIANT_TEMPLATES[id].weight;
    if (r < 0) return id;
  }
  return VARIANT_TEMPLATE_IDS[VARIANT_TEMPLATE_IDS.length - 1]!;
}

function buildScenario(
  seed: string,
  attempt: number,
  template: VariantTemplate,
  candidates: readonly CastCandidate[],
  officials: readonly CastCandidate[],
  castStream: RngStream,
  scheduleStream: RngStream,
  clueStream: RngStream,
): GeneratedScenario | { readonly issues: readonly ScenarioIssue[] } {
  // 1. Schedules first (so we know whether witness_c is needed), then people.
  const slots = CAST_SLOT_ORDER.filter((s) => s !== 'antagonist' || template.threat === 'credible');
  const schedules = new Map<CastSlotId, SchedulePresetId>();
  for (const slot of slots) schedules.set(slot, scheduleStream.pick(CAST_SLOTS[slot].schedules));
  const needsC = SCHEDULE_PRESETS[schedules.get('witness_b')!].intention !== 'long_stay';
  const wanted = slots.filter((s) => s !== 'witness_c' || needsC);
  const optional = new Set<CastSlotId>(OPTIONAL_CAST_SLOTS);

  const free = [...candidates];
  const chosen = new Map<CastSlotId, CastCandidate>();
  for (const slot of wanted) {
    // Optional slots never take the last uncast opening person: someone ordinary always remains.
    const eligible = optional.has(slot) && free.length <= 1 ? [] : free.filter((c) => CAST_SLOTS[slot].eligibleRoles.includes(c.roleId));
    if (eligible.length === 0) {
      if (optional.has(slot)) continue;
      return { issues: [{ code: 'not_enough_people', message: `Nobody eligible for slot "${slot}"` }] };
    }
    const person = castStream.pick(eligible);
    chosen.set(slot, person);
    free.splice(free.indexOf(person), 1);
  }

  // 2. Knowledge and independence groups. Echo shares witness_a's group: one source, however often it is repeated.
  const purpose = template.purposeClaim;
  const decoyClaim = template.decoyClaims.length > 0 ? castStream.pick(template.decoyClaims) : null;
  const knowledge: KnowledgeDef[] = [];
  const cast: CastBinding[] = [];
  for (const [slot, person] of chosen) {
    const spec = SLOT_KNOWLEDGE[slot];
    const claimId = spec.claim === 'visitors' ? CLAIM_VISITORS : spec.claim === 'purpose' ? purpose : spec.claim === 'decoy' ? decoyClaim : null;
    const knowledgeIds: string[] = [];
    if (claimId) {
      const id = `know_${slot}`;
      knowledge.push({ id, claimId, access: spec.access, independenceGroupId: `grp_${spec.groupOf ?? slot}` });
      knowledgeIds.push(id);
    }
    cast.push({ slot, npcId: person.npcId, bodyId: person.bodyId, roleId: person.roleId, schedule: schedules.get(slot)!, knowledgeIds });
  }

  const truth: Record<string, boolean> = {};
  for (const c of SCENARIO_CLAIMS) truth[c.id] = c.id === CLAIM_VISITORS || c.id === purpose;
  const assignments: NpcAssignment[] = cast.map((b) => ({
    npcId: b.npcId,
    allegiance: b.slot === 'antagonist' ? 'fictional_antagonist' : 'civilian',
    knowledgeIds: b.knowledgeIds,
  }));
  const variant: ScenarioVariantDef = { id: template.id, threat: template.threat, truth, assignments };

  // 2b. The one authored revision (credible only). Seen facts and everyone else's knowledge stay; the old purpose
  //     prediction stops being true and the insider/confirmer now hold the changed plans (firsthand, own groups).
  let revised: ScenarioVariantDef | null = null;
  if (template.revision) {
    const revisedKnowledge = new Map<CastSlotId, string>();
    for (const slot of REVISION_SLOTS) {
      if (!chosen.has(slot)) continue;
      const id = `know_${slot}_r1`;
      knowledge.push({ id, claimId: CLAIM_PLANS_CHANGED, access: 'firsthand', independenceGroupId: `grp_${slot}` });
      revisedKnowledge.set(slot, id);
    }
    const revisedTruth: Record<string, boolean> = {};
    for (const c of SCENARIO_CLAIMS) revisedTruth[c.id] = c.id === CLAIM_VISITORS || c.id === CLAIM_PLANS_CHANGED;
    revised = {
      id: revisionVariantId(template.id),
      threat: template.threat,
      revisionOf: template.id,
      truth: revisedTruth,
      assignments: cast.map((b) => ({
        npcId: b.npcId,
        allegiance: b.slot === 'antagonist' ? 'fictional_antagonist' : 'civilian',
        knowledgeIds: revisedKnowledge.has(b.slot) ? [revisedKnowledge.get(b.slot)!] : b.knowledgeIds,
      })),
      supersedes: REVISION_SUPERSEDES,
      opens: [OBJ_RECHECK],
    };
  }

  // 3. Clues: the first lead points at witness_a or (sometimes) the echo who repeats them; corroboration at a
  //    reliable independent witness; purpose at the insider. Wording is drawn per visible role.
  const reliable = (slot: CastSlotId) => chosen.has(slot) && SCHEDULE_PRESETS[schedules.get(slot)!].intention === 'long_stay';
  const hearSource: CastSlotId = reliable('echo') && clueStream.next() < 0.35 ? 'echo' : 'witness_a';
  const corroborateSource: CastSlotId = reliable('witness_b') ? 'witness_b' : 'witness_c';
  const used = new Set<string>();
  const clue = (objectiveId: string, claimId: string, kind: ClueKind, slot: CastSlotId): ClueDef | null => {
    const person = chosen.get(slot);
    const pool = person ? CLUE_TEXT_POOLS[kind][person.roleId] : undefined;
    if (!person || !pool || pool.length === 0) return null;
    // Two clues about different people never share wording (both may be, say, voters).
    const fresh = pool.filter((k) => !used.has(k));
    const textKey = clueStream.pick(fresh.length > 0 ? fresh : pool);
    used.add(textKey);
    return { id: `clue_${objectiveId.replace(/^obj_/, '')}`, objectiveId, claimId, textKey, sourceRoleId: person.roleId };
  };
  const clues = [
    clue(OBJ_HEAR, CLAIM_VISITORS, 'visitors', hearSource),
    clue(OBJ_CORROBORATE, CLAIM_VISITORS, 'visitors', corroborateSource),
    clue(OBJ_PURPOSE, purpose, 'purpose', 'insider'),
    // Once the purpose is known, the report needs it corroborated: point at the second firsthand source.
    clue(OBJ_REPORT, purpose, 'purpose', 'confirmer'),
    // The new lead after a revision (only visible once a recovery objective is open).
    ...(revised ? [clue(OBJ_RECHECK, CLAIM_PLANS_CHANGED, 'revised', 'insider'), clue(OBJ_REPORT_REVISED, CLAIM_PLANS_CHANGED, 'revised', 'confirmer')] : []),
  ].filter((c): c is ClueDef => c !== null);

  const profile = (c: CastCandidate): NpcProfile => ({ id: c.npcId, roleId: c.roleId, personalityId: c.personalityId, scheduleId: c.scheduleId });
  const content: InvestigationContent = {
    npcs: [...[...chosen.values()].map(profile), ...officials.map(profile)],
    claims: SCENARIO_CLAIMS,
    knowledge,
    variants: revised ? [variant, revised] : [variant],
    missions: [{ id: SCENARIO_MISSION_ID, kind: 'primary', titleKey: SCENARIO_MISSION_TITLE_KEY, objectives: scenarioObjectives(template) }],
    dialogues: [],
    clues,
  };
  return {
    seed,
    templateId: template.id,
    threat: template.threat,
    attempt,
    content,
    scenario: { seed, variantId: template.id, revision: 0, revisionCount: 0, lastRevisionAtSeconds: null },
    cast,
    officialIds: officials.map((o) => o.npcId),
    revision: revised && template.revision ? { variantId: revised.id, latestAtMinutes: template.revision.latestAtMinutes } : null,
  };
}

// -------------------------------------------------------------------------------------------------------------
// Solvability and timing
// -------------------------------------------------------------------------------------------------------------

interface Interval {
  readonly from: number;
  readonly until: number;
}

/**
 * When a cast member can be relied on to be around, in fictional elapsed seconds. Conservative: a stay that depends
 * on coming back later is never "reliable" (people may decide not to return), and `natural` (the person's own
 * Prompt 41 intention) is unknown in advance. Mood-driven safe departures can still remove anyone; the objectives'
 * authored partial outcomes cover that at runtime.
 */
export function reliablePresence(schedule: SchedulePresetId, endSeconds: number): Interval | null {
  const preset = SCHEDULE_PRESETS[schedule];
  if (preset.intention === 'long_stay') return { from: 0, until: endSeconds };
  if (preset.intention === 'leave_and_return') return { from: 0, until: preset.dwellSeconds ?? 0 };
  return null;
}

/** Every presence window including the ones that depend on a return (for diagnostics and the dev panel). */
export function plannedPresence(schedule: SchedulePresetId, endSeconds: number): readonly (Interval & { readonly needsReturn: boolean })[] {
  const preset = SCHEDULE_PRESETS[schedule];
  if (preset.intention === 'long_stay') return [{ from: 0, until: endSeconds, needsReturn: false }];
  if (preset.intention === 'leave_and_return') {
    return [
      { from: 0, until: preset.dwellSeconds ?? 0, needsReturn: false },
      { from: preset.returnAtSeconds ?? endSeconds, until: endSeconds, needsReturn: true },
    ];
  }
  return [];
}

/**
 * The checks every generated scenario must pass:
 * - each essential discover objective has a reliable source whose presence covers enough of its window;
 * - each essential corroborate objective has two reliable firsthand sources in different independence groups, so
 *   corroboration never hangs on a random return; the same holds for every reported claim, because a report fully
 *   resolves only on a corroborated claim (this is the attainable prevention route);
 * - a report recipient (an official) exists, and every claim an essential objective requires is true;
 * - only beliefs may be false (nobody "saw" something untrue), and every true claim a rumour contradicts has a
 *   reliable firsthand source: misleading accounts never make the truth unknowable;
 * - credible variants have exactly one abstract fictional antagonist with no knowledge; benign variants have none;
 * - nobody is cast twice.
 */
export function checkScenarioSolvability(s: GeneratedScenario, timing: ScenarioTiming): ScenarioIssue[] {
  const issues: ScenarioIssue[] = [];
  const add = (code: ScenarioIssueCode, message: string) => issues.push({ code, message });
  const end = (timing.closeMinutes - timing.clockStartMinutes) * 60;
  const start = timing.investigationStartSeconds ?? 1800;
  const minLead = timing.minLeadSeconds ?? 1800;
  const variant = s.content.variants[0]!;
  const kById = new Map(s.content.knowledge.map((k) => [k.id, k]));
  const toElapsed = (minutes: number) => (minutes - timing.clockStartMinutes) * 60;
  /** A window only exists for solvability when it covers a positive span of playable time. */
  const hasPlayableWindow = (window: Interval) => window.until > window.from;

  const ids = s.cast.map((b) => b.npcId);
  if (new Set(ids).size !== ids.length) add('duplicate_cast', 'A person fills two cast slots');
  if (s.officialIds.length === 0 || !s.content.npcs.some((n) => n.roleId === REPORT_ROLE)) add('no_report_recipient', 'No official to report to');

  /** Reliable sources of a claim (optionally firsthand only), as their independence groups with coverage. */
  const sourcesFor = (claimId: string, firsthandOnly: boolean, window: Interval) => {
    const groups = new Set<string>();
    if (!hasPlayableWindow(window)) return groups;
    const requiredLead = Math.min(minLead, window.until - window.from);
    for (const b of s.cast) {
      const presence = reliablePresence(b.schedule, end);
      if (!presence) continue;
      const overlap = Math.min(presence.until, window.until) - Math.max(presence.from, window.from);
      // Every counted source must be reliably present for a positive part of the objective's playable window.
      if (overlap <= 0 || overlap < requiredLead) continue;
      for (const kid of b.knowledgeIds) {
        const k = kById.get(kid);
        if (!k || k.claimId !== claimId || k.access === 'belief' || (firsthandOnly && k.access !== 'firsthand')) continue;
        groups.add(k.independenceGroupId);
      }
    }
    return groups;
  };

  // Recovery objectives (locked until a revision opens them, or depending on one) belong to the revision check.
  const defs = new Map(s.content.missions.flatMap((m) => m.objectives).map((o) => [o.id, o]));
  const recoveryOnly = (id: string, seen = new Set<string>()): boolean => {
    const o = defs.get(id);
    if (!o || seen.has(id)) return false;
    seen.add(id);
    return !!o.startsLocked || o.prerequisites.some((p) => recoveryOnly(p, seen));
  };
  for (const m of s.content.missions) {
    for (const o of m.objectives) {
      if (!o.essential || recoveryOnly(o.id)) continue;
      const claimId = o.requirement.claimId;
      if (!variant.truth[claimId]) add('required_claim_false', `${o.id} requires "${claimId}", which is false in ${variant.id}`);
      const window: Interval = {
        from: Math.max(start, o.window?.opensAtMinutes !== undefined ? toElapsed(o.window.opensAtMinutes) : 0),
        until: Math.min(end, o.window?.closesAtMinutes !== undefined ? toElapsed(o.window.closesAtMinutes) : end),
      };
      // No playable time means no source can satisfy this objective. Reject it before counting anyone as a source.
      if (!hasPlayableWindow(window)) {
        add('no_playable_window', `${o.id}: its window ends before it has any playable time`);
        continue;
      }
      if (o.requirement.kind === 'discover_claim' && sourcesFor(claimId, false, window).size === 0) {
        add('no_reliable_lead', `${o.id}: nobody reliably present can tell the player "${claimId}"`);
      }
      if (o.requirement.kind === 'corroborate_claim' && sourcesFor(claimId, true, window).size < 2) {
        add('no_reliable_corroboration', `${o.id}: fewer than two reliable independent firsthand sources`);
      }
      if (o.requirement.kind === 'report_claim' && sourcesFor(claimId, true, window).size < 2) {
        add('report_unverifiable', `${o.id}: "${claimId}" cannot be corroborated in time, so the report could never fully resolve`);
      }
    }
  }

  const contradicts = new Map(s.content.claims.map((c) => [c.id, c.contradicts ?? []]));
  // Only knowledge someone holds in the starting variant (revision-only knowledge is checked by the revision check).
  const held = new Set(variant.assignments.flatMap((a) => a.knowledgeIds));
  for (const k of s.content.knowledge) {
    if (!held.has(k.id) || variant.truth[k.claimId]) continue;
    if (k.access !== 'belief') add('false_firsthand', `${k.id} holds false claim "${k.claimId}" as ${k.access}`);
    for (const other of contradicts.get(k.claimId) ?? []) {
      if (variant.truth[other] && sourcesFor(other, true, { from: start, until: end }).size === 0) {
        add('truth_unknowable', `Rumour "${k.claimId}" contradicts "${other}", which has no reliable firsthand source`);
      }
    }
  }

  const antagonists = variant.assignments.filter((a) => a.allegiance === 'fictional_antagonist');
  if (antagonists.some((a) => a.knowledgeIds.length > 0)) add('antagonist_has_knowledge', 'The fictional antagonist must hold no knowledge');
  if (variant.threat === 'credible' ? antagonists.length !== 1 : antagonists.length !== 0) {
    add('threat_mismatch', `${variant.threat} variant with ${antagonists.length} fictional antagonist(s)`);
  }
  return issues;
}

/**
 * The revision's recovery path must be attainable whenever a revision may start (Prompt 43): from the latest start
 * minute to the recovery report's deadline, the changed plans need a reliable source (discover) and two reliable,
 * independent firsthand sources (the report resolves only on a corroborated claim), and every observation the
 * starting variant made true must stay true (seen facts never change).
 */
export function checkRevisionSolvability(s: GeneratedScenario, timing: ScenarioTiming): ScenarioIssue[] {
  if (!s.revision) return [];
  const issues: ScenarioIssue[] = [];
  const add = (message: string) => issues.push({ code: 'revision_unrecoverable', message });
  const base = s.content.variants.find((v) => v.id === s.templateId);
  const revised = s.content.variants.find((v) => v.id === s.revision!.variantId);
  if (!base || !revised) return [{ code: 'revision_unrecoverable', message: 'Revision variant missing' }];
  const end = (timing.closeMinutes - timing.clockStartMinutes) * 60;
  const minLead = timing.minLeadSeconds ?? 1800;
  const toElapsed = (minutes: number) => (minutes - timing.clockStartMinutes) * 60;
  const kById = new Map(s.content.knowledge.map((k) => [k.id, k]));
  const scheduleOf = new Map(s.cast.map((b) => [b.npcId, b.schedule]));
  const claimKind = new Map(s.content.claims.map((c) => [c.id, c.kind]));
  for (const [claimId, isTrue] of Object.entries(base.truth)) {
    if (isTrue && claimKind.get(claimId) === 'observation' && !revised.truth[claimId]) add(`Observation "${claimId}" would stop being true`);
  }
  const objectives = new Map(s.content.missions.flatMap((m) => m.objectives).map((o) => [o.id, o]));
  for (const id of revised.opens ?? []) {
    const o = objectives.get(id);
    if (!o) add(`Recovery objective "${id}" is missing`);
  }
  const report = [...objectives.values()].find((o) => o.requirement.kind === 'report_claim' && o.requirement.claimId === CLAIM_PLANS_CHANGED);
  if (!report?.window?.closesAtMinutes) {
    add('Recovery report has no deadline');
    return issues;
  }
  const window = { from: toElapsed(s.revision.latestAtMinutes), until: Math.min(end, toElapsed(report.window.closesAtMinutes)) };
  if (window.until - window.from < minLead) add(`Only ${Math.round((window.until - window.from) / 60)} fictional minutes to recover after the latest revision`);
  const groups = new Set<string>();
  for (const a of revised.assignments) {
    const schedule = scheduleOf.get(a.npcId);
    const presence = schedule ? reliablePresence(schedule, end) : null;
    if (!presence || Math.min(presence.until, window.until) - Math.max(presence.from, window.from) < minLead) continue;
    for (const kid of a.knowledgeIds) {
      const k = kById.get(kid);
      if (k && k.claimId === CLAIM_PLANS_CHANGED && k.access === 'firsthand') groups.add(k.independenceGroupId);
    }
  }
  if (groups.size < 2) add('The changed plans cannot be corroborated by two reliable independent sources after a revision');
  return issues;
}
