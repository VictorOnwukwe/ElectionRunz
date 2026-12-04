import {
  CONTENT_ID_PATTERN,
  NPC_ID_PATTERN,
  COVER_SAFE_INTENTS,
  DIALOGUE_EXIT,
  MAX_CHOICES_PER_NODE,
  type DialogueCondition,
  type DialogueEffect,
  type DialogueGraph,
  type InvestigationContent,
  type ObjectiveDef,
} from './contracts';

export type ValidationCode =
  | 'bad_id'
  | 'duplicate_id'
  | 'missing_ref'
  | 'prerequisite_cycle'
  | 'missing_fallback'
  | 'bad_window'
  | 'single_source_essential'
  | 'variant_missing_truth'
  | 'variant_bad_revision'
  | 'revision_without_recovery'
  | 'dialogue_bad_entry'
  | 'dialogue_no_choices'
  | 'dialogue_too_many_choices'
  | 'dialogue_no_unconditional_choice'
  | 'dialogue_unreachable_node'
  | 'dialogue_no_exit_path'
  | 'cover_unsafe_intent'
  | 'missing_text_key'
  | 'clue_mismatch'
  | 'clue_unsatisfiable'
  | 'orphan_objective';

export interface ValidationIssue {
  readonly code: ValidationCode;
  /** Where in the content, e.g. `dialogues.dlg_vendor.nodes.n_greet.choices.c_ask`. */
  readonly path: string;
  readonly message: string;
}

export interface ValidateOptions {
  /** When given, every text key in the content must pass it (e.g. the localization lookup for each language). */
  readonly hasTextKey?: (key: string) => boolean;
}

/**
 * Static checks on authored investigation content. Runs in tests (and later at dev load); returns every problem
 * instead of throwing at the first, so content authors see the whole list. An empty array means valid.
 *
 * It does not prove a mission is solvable at runtime under every timing (that is the seed sweep in Prompt 41); it
 * proves the graph has no missing IDs, no cycles, no dangling dialogue references, no dead-end node, no cover
 * effect on a safe intent, and no essential objective that hangs on a single source.
 */
export function validateInvestigationContent(content: InvestigationContent, options: ValidateOptions = {}): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const add = (code: ValidationCode, path: string, message: string) => issues.push({ code, path, message });
  const textKey = (key: string, path: string) => {
    if (options.hasTextKey && !options.hasTextKey(key)) add('missing_text_key', path, `Unknown text key "${key}"`);
  };

  const index = <T extends { readonly id: string }>(items: readonly T[], kind: string, pattern: RegExp = CONTENT_ID_PATTERN): Map<string, T> => {
    const map = new Map<string, T>();
    items.forEach((item, i) => {
      const path = `${kind}[${i}]`;
      if (typeof item.id !== 'string' || !pattern.test(item.id)) add('bad_id', path, `Invalid ${kind} id "${String(item.id)}"`);
      else if (map.has(item.id)) add('duplicate_id', path, `Duplicate ${kind} id "${item.id}"`);
      else map.set(item.id, item);
    });
    return map;
  };

  const npcs = index(content.npcs, 'npcs', NPC_ID_PATTERN);
  const claims = index(content.claims, 'claims');
  const knowledge = index(content.knowledge, 'knowledge');
  const variants = index(content.variants, 'variants');
  index(content.missions, 'missions');
  index(content.dialogues, 'dialogues');
  const objectives = index(
    content.missions.flatMap((m) => m.objectives),
    'objectives',
  );

  // Claims and knowledge
  for (const c of claims.values()) {
    textKey(c.textKey, `claims.${c.id}`);
    for (const other of c.contradicts ?? []) {
      if (!claims.has(other)) add('missing_ref', `claims.${c.id}.contradicts`, `Unknown claim "${other}"`);
    }
  }
  for (const k of knowledge.values()) {
    if (!claims.has(k.claimId)) add('missing_ref', `knowledge.${k.id}`, `Unknown claim "${k.claimId}"`);
    if (!k.independenceGroupId || !CONTENT_ID_PATTERN.test(k.independenceGroupId)) add('bad_id', `knowledge.${k.id}`, 'Missing or invalid independence group');
  }

  // Variants
  for (const v of variants.values()) {
    const path = `variants.${v.id}`;
    for (const c of claims.keys()) if (typeof v.truth[c] !== 'boolean') add('variant_missing_truth', path, `No truth value for claim "${c}"`);
    for (const c of Object.keys(v.truth)) if (!claims.has(c)) add('missing_ref', `${path}.truth`, `Unknown claim "${c}"`);
    const seen = new Set<string>();
    for (const a of v.assignments) {
      if (!npcs.has(a.npcId)) add('missing_ref', `${path}.assignments`, `Unknown npc "${a.npcId}"`);
      if (seen.has(a.npcId)) add('duplicate_id', `${path}.assignments`, `NPC "${a.npcId}" assigned twice`);
      seen.add(a.npcId);
      for (const k of a.knowledgeIds) if (!knowledge.has(k)) add('missing_ref', `${path}.assignments.${a.npcId}`, `Unknown knowledge "${k}"`);
    }
    for (const o of [...(v.supersedes ?? []), ...(v.opens ?? [])]) {
      if (!objectives.has(o)) add('missing_ref', path, `Unknown objective "${o}"`);
    }
    if (v.revisionOf !== undefined) {
      const parent = variants.get(v.revisionOf);
      if (!parent) add('missing_ref', `${path}.revisionOf`, `Unknown variant "${v.revisionOf}"`);
      else if (parent.revisionOf !== undefined) add('variant_bad_revision', path, 'A revision may only replace a starting variant (one revision per run)');
      else if (parent.threat !== v.threat) add('variant_bad_revision', path, 'A revision cannot change the threat level');
      const supersedesEssential = (v.supersedes ?? []).some((o) => objectives.get(o)?.essential);
      if (supersedesEssential && (v.opens ?? []).length === 0) {
        add('revision_without_recovery', path, 'Supersedes an essential objective but opens no recovery objective');
      }
    } else if ((v.supersedes ?? []).length > 0 || (v.opens ?? []).length > 0) {
      add('variant_bad_revision', path, 'Only revision variants may supersede or open objectives');
    }
  }

  // Objectives
  const claimSources = sourcesByClaim(content, false);
  const firsthandSources = sourcesByClaim(content, true);
  for (const o of objectives.values()) {
    const path = `objectives.${o.id}`;
    textKey(o.textKey, path);
    const r = o.requirement;
    if (!claims.has(r.claimId)) add('missing_ref', `${path}.requirement`, `Unknown claim "${r.claimId}"`);
    for (const p of o.prerequisites) if (!objectives.has(p)) add('missing_ref', `${path}.prerequisites`, `Unknown objective "${p}"`);
    if (o.onSourceUnavailable === 'fallback') {
      if (!o.fallbackObjectiveId) add('missing_fallback', path, 'onSourceUnavailable is "fallback" but no fallbackObjectiveId');
      else if (!objectives.has(o.fallbackObjectiveId)) add('missing_ref', `${path}.fallbackObjectiveId`, `Unknown objective "${o.fallbackObjectiveId}"`);
    } else if (o.fallbackObjectiveId && !objectives.has(o.fallbackObjectiveId)) {
      add('missing_ref', `${path}.fallbackObjectiveId`, `Unknown objective "${o.fallbackObjectiveId}"`);
    }
    // Soft-lock guard: an essential discover/corroborate objective that simply expires when its source is lost needs
    // sources in two independence groups in every variant where its claim is true. `partial`/`fallback` degrade.
    // Counted as the runtime counts them: any access for a discover objective (a hearsay lead satisfies it), firsthand
    // only for a corroborate objective (corroboration and its reachability check ignore hearsay and belief).
    if (o.essential && o.onSourceUnavailable === 'expire' && r.kind !== 'report_claim') {
      const sources = r.kind === 'corroborate_claim' ? firsthandSources : claimSources;
      for (const v of variants.values()) {
        const groups = sources.get(v.id)?.get(r.claimId) ?? new Set<string>();
        if (v.truth[r.claimId] && groups.size < 2) {
          add('single_source_essential', `${path}`, `In variant "${v.id}" only ${groups.size} independent source(s) and no graceful outcome`);
        }
      }
    }
    if (o.window?.opensAtMinutes !== undefined && o.window?.closesAtMinutes !== undefined && o.window.opensAtMinutes >= o.window.closesAtMinutes) {
      add('bad_window', `${path}.window`, 'Window opens at or after it closes');
    }
  }
  for (const cycle of findCycles(objectives)) add('prerequisite_cycle', `objectives.${cycle[0]}`, `Prerequisite cycle: ${cycle.join(' -> ')}`);

  // Orphans: a locked-until-opened objective nothing ever opens can never become available.
  const opened = new Set<string>();
  for (const v of variants.values()) for (const id of v.opens ?? []) opened.add(id);
  for (const o of objectives.values()) if (o.fallbackObjectiveId) opened.add(o.fallbackObjectiveId);
  for (const o of objectives.values()) {
    if (o.startsLocked && !opened.has(o.id)) add('orphan_objective', `objectives.${o.id}`, 'Starts locked but no variant opens it and no objective falls back to it');
  }

  // Clues: well-formed, and satisfiable in every variant where the claim is true and the objective still applies.
  const clues = index(content.clues ?? [], 'clues');
  const roleOf = new Map(content.npcs.map((n) => [n.id, n.roleId]));
  const kClaim = new Map(content.knowledge.map((k) => [k.id, k.claimId]));
  for (const c of clues.values()) {
    const path = `clues.${c.id}`;
    textKey(c.textKey, path);
    const obj = objectives.get(c.objectiveId);
    if (!obj) add('missing_ref', path, `Unknown objective "${c.objectiveId}"`);
    else if (obj.requirement.claimId !== c.claimId) add('clue_mismatch', path, 'Clue claim differs from its objective\'s claim');
    if (!claims.has(c.claimId)) add('missing_ref', path, `Unknown claim "${c.claimId}"`);
    for (const v of variants.values()) {
      if (!v.truth[c.claimId] || (v.supersedes ?? []).includes(c.objectiveId)) continue;
      const holder = v.assignments.some((a) => roleOf.get(a.npcId) === c.sourceRoleId && a.knowledgeIds.some((k) => kClaim.get(k) === c.claimId));
      if (!holder) add('clue_unsatisfiable', path, `In variant "${v.id}" nobody with role "${c.sourceRoleId}" holds the claim`);
    }
  }

  // Dialogues
  for (const g of content.dialogues) validateDialogue(g, { knowledge, claims, objectives, add, textKey });

  return issues;
}

/**
 * variantId -> claimId -> independence groups of the NPCs who hold knowledge of it in that variant. With
 * `firsthandOnly`, hearsay and belief are left out (what can corroborate a claim at runtime).
 */
function sourcesByClaim(content: InvestigationContent, firsthandOnly: boolean): Map<string, Map<string, Set<string>>> {
  const kById = new Map(content.knowledge.map((k) => [k.id, k]));
  const out = new Map<string, Map<string, Set<string>>>();
  for (const v of content.variants) {
    const perClaim = new Map<string, Set<string>>();
    for (const a of v.assignments) {
      for (const kid of a.knowledgeIds) {
        const k = kById.get(kid);
        if (!k || (firsthandOnly && k.access !== 'firsthand')) continue;
        let set = perClaim.get(k.claimId);
        if (!set) perClaim.set(k.claimId, (set = new Set()));
        set.add(k.independenceGroupId);
      }
    }
    out.set(v.id, perClaim);
  }
  return out;
}

/** Each cycle once, as the list of objective ids along it (first id repeated at the end). */
function findCycles(objectives: ReadonlyMap<string, ObjectiveDef>): string[][] {
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const visit = (id: string) => {
    state.set(id, 'visiting');
    stack.push(id);
    for (const p of objectives.get(id)?.prerequisites ?? []) {
      if (!objectives.has(p)) continue;
      const s = state.get(p);
      if (s === 'visiting') cycles.push([...stack.slice(stack.indexOf(p)), p]);
      else if (s === undefined) visit(p);
    }
    stack.pop();
    state.set(id, 'done');
  };
  for (const id of objectives.keys()) if (!state.has(id)) visit(id);
  return cycles;
}

interface DialogueCtx {
  readonly knowledge: ReadonlyMap<string, unknown>;
  readonly claims: ReadonlyMap<string, unknown>;
  readonly objectives: ReadonlyMap<string, unknown>;
  add(code: ValidationCode, path: string, message: string): void;
  textKey(key: string, path: string): void;
}

function validateDialogue(g: DialogueGraph, ctx: DialogueCtx): void {
  const base = `dialogues.${g.id}`;
  const nodes = new Map<string, DialogueGraph['nodes'][number]>();
  for (const n of g.nodes) {
    if (!CONTENT_ID_PATTERN.test(n.id) || n.id === DIALOGUE_EXIT) ctx.add('bad_id', `${base}.nodes`, `Invalid node id "${n.id}"`);
    else if (nodes.has(n.id)) ctx.add('duplicate_id', `${base}.nodes`, `Duplicate node id "${n.id}"`);
    else nodes.set(n.id, n);
  }
  if (!nodes.has(g.entryNodeId)) ctx.add('dialogue_bad_entry', base, `Entry node "${g.entryNodeId}" does not exist`);

  const checkCondition = (c: DialogueCondition, path: string): void => {
    switch (c.kind) {
      case 'npc_knows':
        if (!ctx.knowledge.has(c.knowledgeId)) ctx.add('missing_ref', path, `Unknown knowledge "${c.knowledgeId}"`);
        break;
      case 'evidence_at_least':
        if (!ctx.claims.has(c.claimId)) ctx.add('missing_ref', path, `Unknown claim "${c.claimId}"`);
        break;
      case 'objective_is':
        if (!ctx.objectives.has(c.objectiveId)) ctx.add('missing_ref', path, `Unknown objective "${c.objectiveId}"`);
        break;
      case 'not':
        checkCondition(c.condition, path);
        break;
      case 'trust_at_least':
      case 'clock_after':
      case 'personality_is':
      case 'role_is':
      case 'queue_is':
      case 'familiarity_at_least':
      case 'mood_at_most':
      case 'choice_taken':
        break;
    }
  };
  const checkEffect = (e: DialogueEffect, path: string): void => {
    if (e.kind === 'disclose' && !ctx.knowledge.has(e.knowledgeId)) ctx.add('missing_ref', path, `Unknown knowledge "${e.knowledgeId}"`);
    if (e.kind === 'set_objective' && !ctx.objectives.has(e.objectiveId)) ctx.add('missing_ref', path, `Unknown objective "${e.objectiveId}"`);
  };

  for (const n of nodes.values()) {
    const npath = `${base}.nodes.${n.id}`;
    ctx.textKey(n.lineKey, npath);
    for (const [i, v] of (n.lineVariants ?? []).entries()) {
      const vpath = `${npath}.lineVariants[${i}]`;
      ctx.textKey(v.textKey, vpath);
      for (const cond of v.conditions ?? []) checkCondition(cond, vpath);
    }
    if (n.choices.length === 0) ctx.add('dialogue_no_choices', npath, 'Node has no choices');
    if (n.choices.length > MAX_CHOICES_PER_NODE) ctx.add('dialogue_too_many_choices', npath, `${n.choices.length} choices (max ${MAX_CHOICES_PER_NODE})`);
    if (n.choices.length > 0 && !n.choices.some((c) => !c.conditions || c.conditions.length === 0)) {
      ctx.add('dialogue_no_unconditional_choice', npath, 'Every choice is conditional; the player could be stuck');
    }
    const choiceIds = new Set<string>();
    for (const c of n.choices) {
      const cpath = `${npath}.choices.${c.id}`;
      if (!CONTENT_ID_PATTERN.test(c.id)) ctx.add('bad_id', cpath, `Invalid choice id "${c.id}"`);
      else if (choiceIds.has(c.id)) ctx.add('duplicate_id', cpath, `Duplicate choice id "${c.id}"`);
      choiceIds.add(c.id);
      ctx.textKey(c.textKey, cpath);
      if (c.next !== DIALOGUE_EXIT && !nodes.has(c.next)) ctx.add('missing_ref', cpath, `Next node "${c.next}" does not exist`);
      if (c.withheldNext !== undefined && !nodes.has(c.withheldNext)) ctx.add('missing_ref', cpath, `Withheld node "${c.withheldNext}" does not exist`);
      for (const cond of c.conditions ?? []) checkCondition(cond, cpath);
      for (const e of c.effects ?? []) checkEffect(e, cpath);
      if (COVER_SAFE_INTENTS.includes(c.intent) && (c.effects ?? []).some((e) => e.kind === 'cover_signal')) {
        ctx.add('cover_unsafe_intent', cpath, `A "${c.intent}" choice can never affect cover`);
      }
    }
  }

  // Reachability from the entry node, and a path to exit from every reachable node (ignoring conditions; the
  // unconditional-choice rule above guarantees the player is never stuck on a node itself).
  if (!nodes.has(g.entryNodeId)) return;
  const reachable = new Set<string>();
  const queue = [g.entryNodeId];
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (reachable.has(id)) continue;
    reachable.add(id);
    for (const c of nodes.get(id)?.choices ?? []) {
      if (c.next !== DIALOGUE_EXIT && nodes.has(c.next)) queue.push(c.next);
      if (c.withheldNext !== undefined && nodes.has(c.withheldNext)) queue.push(c.withheldNext);
    }
  }
  for (const id of nodes.keys()) if (!reachable.has(id)) ctx.add('dialogue_unreachable_node', `${base}.nodes.${id}`, 'Not reachable from the entry node');

  const canExit = new Set<string>();
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of nodes.values()) {
      if (canExit.has(n.id)) continue;
      if (n.choices.some((c) => c.next === DIALOGUE_EXIT || canExit.has(c.next))) {
        canExit.add(n.id);
        changed = true;
      }
    }
  }
  for (const id of reachable) if (!canExit.has(id)) ctx.add('dialogue_no_exit_path', `${base}.nodes.${id}`, 'No path from this node ever reaches an exit');
}
