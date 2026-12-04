import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../core/i18n/translations';
import type { InvestigationDomainEvent, NpcAvailability } from './contracts';
import { InvestigationRuntime } from './InvestigationRuntime';
import { resolveSources } from './investigationRules';
import {
  checkScenarioSolvability,
  generateScenario,
  isValidRunSeed,
  newRunSeed,
  normaliseRunSeed,
  type CastCandidate,
  type GeneratedScenario,
  type ScenarioTiming,
} from './ScenarioGenerator';
import { CLAIM_VISITORS, OBJ_CORROBORATE, OBJ_HEAR, OBJ_PURPOSE, OBJ_REPORT, REPORT_ROLE, SCENARIO_MISSION_ID, VARIANT_TEMPLATE_IDS } from './scenarioPools';
import { validateInvestigationContent } from './validateInvestigation';

/** The opening population exactly as the game registers it (Prompt 37 order and roles). */
function openingCast(seed: string): { candidates: CastCandidate[]; officials: CastCandidate[] } {
  const roles = ['voter', 'voter', 'voter', 'voter', 'voter', 'observer', 'local_resident', 'vendor'];
  const candidates = roles.map((roleId, i) => ({
    npcId: `npc:${seed}:${i + 1}`,
    bodyId: `civ_0${i + 1}`,
    roleId,
    personalityId: ['warm', 'reserved', 'direct', 'patient'][i % 4]!,
    scheduleId: roleId,
  }));
  const officials = ['official_apo_accreditation', 'official_apo_ballot', 'official_presiding_officer'].map((bodyId, i) => ({
    npcId: `npc:${seed}:${9 + i}`,
    bodyId,
    roleId: 'official',
    personalityId: 'direct',
    scheduleId: 'official',
  }));
  return { candidates, officials };
}

const TIMING: ScenarioTiming = { clockStartMinutes: 8 * 60 + 30, closeMinutes: 14 * 60 + 30 };
const hasTextKey = (k: string) => k in TRANSLATIONS.en && k in TRANSLATIONS.pcm;
const SWEEP = 200;

function gen(seed: string, variantId?: (typeof VARIANT_TEMPLATE_IDS)[number]): GeneratedScenario {
  const { candidates, officials } = openingCast(seed);
  const r = generateScenario(seed, candidates, officials, { ...TIMING, hasTextKey, variantId });
  if (!r.ok) throw new Error(`seed ${seed}: ${r.issues.map((i) => i.message).join('; ')}`);
  return r.scenario;
}

describe('seed sweep (Prompt 42 acceptance)', () => {
  const seeds = Array.from({ length: SWEEP }, (_, i) => `sweep-${i}`);
  const all = seeds.map((s) => gen(s));

  it(`every one of ${SWEEP} seeds yields a valid, solvable, localized scenario`, () => {
    for (const s of all) {
      expect(validateInvestigationContent(s.content, { hasTextKey })).toEqual([]);
      expect(checkScenarioSolvability(s, TIMING)).toEqual([]);
    }
    // The pools are built so the first draw is valid; retries exist as a safety net, not a crutch.
    expect(all.filter((s) => s.attempt > 1)).toEqual([]);
  });

  it('is reproducible: the same seed and people give the identical scenario', () => {
    for (const seed of seeds.slice(0, 50)) expect(JSON.stringify(gen(seed))).toBe(JSON.stringify(gen(seed)));
  });

  it('varies variants, witness roles, schedules, clue wording and decoy rumours across seeds', () => {
    const count = (f: (s: GeneratedScenario) => string) => new Set(all.map(f)).size;
    expect(count((s) => s.templateId)).toBe(3);
    expect(count((s) => s.cast.find((b) => b.slot === 'witness_a')!.roleId)).toBe(3);
    expect(count((s) => s.cast.find((b) => b.slot === 'insider')!.roleId)).toBeGreaterThanOrEqual(3);
    expect(count((s) => s.cast.find((b) => b.slot === 'witness_b')!.schedule)).toBe(3);
    expect(count((s) => (s.content.clues ?? []).map((c) => c.textKey).join('|'))).toBeGreaterThan(40);
    expect(all.some((s) => s.cast.some((b) => b.slot === 'witness_c'))).toBe(true);
    const rumours = new Set(all.flatMap((s) => s.content.knowledge.filter((k) => k.id === 'know_decoy').map((k) => `${s.templateId}:${k.claimId}`)));
    expect(rumours.size).toBe(4); // near_close->midday, midday->near_close, benign->either
    expect(all.filter((s) => s.cast.some((b) => b.slot === 'decoy')).length).toBeGreaterThan(SWEEP / 4);
    expect(all.some((s) => !s.cast.some((b) => b.slot === 'witness_c'))).toBe(true);
    const variantShare = (id: string) => all.filter((s) => s.templateId === id).length / all.length;
    for (const id of VARIANT_TEMPLATE_IDS) expect(variantShare(id)).toBeGreaterThan(0.15);
  });

  it('never contradicts itself and keeps hidden roles abstract', () => {
    for (const s of all) {
      const v = s.content.variants[0]!;
      const kById = new Map(s.content.knowledge.map((k) => [k.id, k]));
      // Only rumours (beliefs) may be false; every observation and overheard intent someone holds is true, in the
      // starting variant and in the revision (Prompt 43).
      for (const variant of s.content.variants) {
        for (const kid of variant.assignments.flatMap((a) => a.knowledgeIds)) {
          const k = kById.get(kid)!;
          if (k.access !== 'belief') expect(variant.truth[k.claimId], `${variant.id} ${kid}`).toBe(true);
        }
      }
      // Exactly one fictional antagonist in credible variants, none in the benign one; never holding knowledge.
      const antagonists = v.assignments.filter((a) => a.allegiance === 'fictional_antagonist');
      expect(antagonists.length).toBe(s.threat === 'credible' ? 1 : 0);
      for (const a of antagonists) expect(a.knowledgeIds).toEqual([]);
      // Officials are never cast; everyone cast is from the opening population; nobody twice.
      expect(s.cast.every((b) => b.roleId !== 'official')).toBe(true);
      expect(new Set(s.cast.map((b) => b.npcId)).size).toBe(s.cast.length);
      // Clues about different people never share wording.
      const clueTexts = (s.content.clues ?? []).map((c) => c.textKey);
      expect(new Set(clueTexts).size).toBe(clueTexts.length);
      // The echo repeats witness_a: same independence group, so it can never corroborate.
      const echo = s.cast.find((b) => b.slot === 'echo');
      if (echo) expect(kById.get(echo.knowledgeIds[0]!)!.independenceGroupId).toBe('grp_witness_a');
      // The journal-facing mission is identical in every variant (no variant leak through objective wording). Credible
      // runs also carry two recovery objectives, locked (and so never shown) unless the revision happens (Prompt 43).
      const visible = s.content.missions[0]!.objectives.filter((o) => !o.startsLocked && !o.prerequisites.includes('obj_recheck_plans'));
      expect(s.content.missions[0]!.objectives.length).toBe(s.threat === 'credible' ? 6 : 4);
      expect(visible.map((o) => `${o.id}:${o.textKey}`)).toEqual([
        `${OBJ_HEAR}:inv.obj.hear_concern`,
        `${OBJ_CORROBORATE}:inv.obj.corroborate_visitors`,
        `${OBJ_PURPOSE}:inv.obj.learn_purpose`,
        `${OBJ_REPORT}:inv.obj.report_findings`,
      ]);
    }
  });

  it('never makes a primary path depend on a random return', () => {
    for (const s of all) {
      const b = s.cast.find((x) => x.slot === 'witness_b')!;
      if (b.schedule !== 'stays_all_day') expect(s.cast.find((x) => x.slot === 'witness_c')?.schedule).toBe('stays_all_day');
      expect(s.cast.find((x) => x.slot === 'witness_a')!.schedule).toBe('stays_all_day');
      expect(s.cast.find((x) => x.slot === 'insider')!.schedule).toBe('stays_all_day');
    }
  });
});

describe('generator options and failure modes', () => {
  it('runs a fixed variant from the dev selector without changing the seed', () => {
    for (const id of VARIANT_TEMPLATE_IDS) {
      const s = gen('fixture-a', id);
      expect(s.templateId).toBe(id);
      expect(s.scenario).toMatchObject({ seed: 'fixture-a', variantId: id, revision: 0 });
    }
  });

  it('reports failure instead of inventing people when the population is too small', () => {
    const { candidates, officials } = openingCast('tiny');
    const r = generateScenario('tiny', candidates.slice(0, 2), officials, TIMING);
    expect(r.ok).toBe(false);
    const r2 = generateScenario('tiny', candidates, [], TIMING);
    expect(r2.ok === false && r2.issues.some((i) => i.code === 'no_report_recipient')).toBe(true);
  });

  it('rejects malformed seeds and normalises typed ones', () => {
    expect(generateScenario('Bad Seed!', [], [], TIMING).ok).toBe(false);
    expect(normaliseRunSeed('  My Seed 42 ')).toBe('myseed42');
    expect(normaliseRunSeed('!!!')).toBeNull();
    let i = 0;
    const seq = [0.1, 0.5, 0.9, 0.2, 0.3, 0.7, 0.05, 0.95];
    expect(isValidRunSeed(newRunSeed(() => seq[i++ % seq.length]!))).toBe(true);
  });
});

describe('solvability checks catch broken scenarios', () => {
  // A credible scenario that also casts the optional decoy (not every seed has room for it).
  const seed = Array.from({ length: 60 }, (_, i) => `checks-${i}`).find((x) => gen(x, 'concern_near_close').cast.some((b) => b.slot === 'decoy'))!;
  const base = () => structuredClone(gen(seed, 'concern_near_close')) as GeneratedScenario & { cast: GeneratedScenario['cast'][number][] };
  const codes = (s: GeneratedScenario) => checkScenarioSolvability(s, TIMING).map((i) => i.code);

  it('needs two reliable independent firsthand witnesses', () => {
    const s = base();
    (s as { cast: unknown[] }).cast = s.cast.filter((b) => b.slot !== 'witness_b' && b.slot !== 'witness_c');
    expect(codes(s)).toContain('no_reliable_corroboration');
  });

  it('does not count a witness who has to come back later', () => {
    const s = base();
    (s as { cast: unknown[] }).cast = s.cast
      .filter((b) => b.slot !== 'witness_c')
      .map((b) => (b.slot === 'witness_b' ? { ...b, schedule: 'steps_out_midmorning' } : b));
    expect(codes(s)).toContain('no_reliable_corroboration');
  });

  it('needs the purpose corroboratable for the report (the attainable prevention route)', () => {
    const s = base();
    (s as { cast: unknown[] }).cast = s.cast.map((b) => (b.slot === 'confirmer' ? { ...b, schedule: 'natural' } : b));
    expect(codes(s)).toEqual(['report_unverifiable']);
  });

  it('needs a reliable source for the purpose, and the truth must outweigh rumours', () => {
    const s = base();
    (s as { cast: unknown[] }).cast = s.cast.map((b) => (b.slot === 'insider' || b.slot === 'confirmer' ? { ...b, schedule: 'natural' } : b));
    expect(codes(s)).toEqual(expect.arrayContaining(['no_reliable_lead', 'truth_unknowable', 'report_unverifiable']));
  });

  it('rejects an objective whose effective window has no playable time instead of counting sources', () => {
    const s = base();
    const defs = s.content.missions.flatMap((m) => m.objectives) as unknown as {
      id: string;
      window?: { opensAtMinutes?: number; closesAtMinutes?: number };
    }[];
    const report = defs.find((o) => o.id === OBJ_REPORT)!;
    // Opens at the clock start, but closes before the investigation becomes playable (09:00).
    report.window = { opensAtMinutes: 8 * 60 + 30, closesAtMinutes: 8 * 60 + 45 };
    expect(codes(s)).toEqual(['no_playable_window']);
  });

  it('rejects an objective window that ends exactly when it becomes playable', () => {
    const s = base();
    const defs = s.content.missions.flatMap((m) => m.objectives) as unknown as {
      id: string;
      window?: { opensAtMinutes?: number; closesAtMinutes?: number };
    }[];
    const report = defs.find((o) => o.id === OBJ_REPORT)!;
    report.window = { closesAtMinutes: 9 * 60 }; // investigation start is 09:00, so the window is empty
    expect(codes(s)).toEqual(['no_playable_window']);
  });

  it('rejects a false claim held as if seen, and an antagonist holding knowledge', () => {
    const s = base();
    const k = s.content.knowledge as unknown as { access: string; id: string }[];
    k.find((x) => x.id === 'know_decoy')!.access = 'firsthand';
    const a = s.content.variants[0]!.assignments as unknown as { allegiance: string; knowledgeIds: string[] }[];
    a.find((x) => x.allegiance === 'fictional_antagonist')!.knowledgeIds = ['know_decoy'];
    expect(codes(s)).toEqual(expect.arrayContaining(['false_firsthand', 'antagonist_has_knowledge']));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// The generated content drives the real mission/evidence runtime
// ---------------------------------------------------------------------------------------------------------------

function play(s: GeneratedScenario) {
  const w = { minutes: 9 * 60 + 30, seconds: 3600, availability: {} as Record<string, NpcAvailability> };
  const rt = new InvestigationRuntime({ clockMinutes: () => w.minutes, availability: (id) => w.availability[id] ?? 'available' }, () => w.seconds);
  rt.load(s.content, s.scenario);
  const tell = (slot: string) => {
    const b = s.cast.find((x) => x.slot === slot);
    if (!b) return false;
    return b.knowledgeIds.some((knowledgeId) => {
      const e: InvestigationDomainEvent = { type: 'knowledge_disclosed', npcId: b.npcId, knowledgeId, eventId: `knowledge_disclosed:${b.npcId}:${knowledgeId}`, atSeconds: ++w.seconds, scenarioRevision: 0 };
      return rt.handleDialogueDomain(e);
    });
  };
  return { w, rt, tell, status: (id: string) => rt.missions.statusOf(id) };
}

describe('generated scenarios play through the mission graph', () => {
  it.each(VARIANT_TEMPLATE_IDS)('%s: corroborate, learn the purpose, report -> mission complete', (variant) => {
    // A seed that casts the optional decoy, so the rumour rule is exercised in every variant.
    const s = Array.from({ length: 60 }, (_, i) => gen(`play-${i}`, variant)).find((x) => x.cast.some((b) => b.slot === 'decoy'))!;
    const p = play(s);
    expect(p.status(OBJ_HEAR)).toBe('available');
    // Hidden truth stays out of the journal: clues are role descriptions only.
    const clues = p.rt.journal({ showOutdated: true }).clues;
    expect(clues.length).toBe(1);
    expect(JSON.stringify(clues)).not.toMatch(/npc:|antagonist|concern_|benign|witness/);
    p.tell('echo'); // hearsay lead only
    p.tell('decoy'); // an unreliable rumour, contradicting the truth
    p.tell('witness_a');
    expect(p.rt.evidence.independentSources(CLAIM_VISITORS)).toBe(1);
    p.tell(s.cast.some((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    expect(p.status(OBJ_CORROBORATE)).toBe('resolved');
    p.tell('insider');
    expect(p.status(OBJ_PURPOSE)).toBe('resolved');
    // One source of the purpose: reporting now is honest but partial; the confirmer's account makes it corroborated.
    expect(p.rt.journal({ showOutdated: true }).clues.map((c) => c.objectiveId)).toEqual([OBJ_REPORT]);
    p.tell('confirmer');
    const purpose = s.content.missions[0]!.objectives.find((o) => o.id === OBJ_PURPOSE)!.requirement.claimId;
    // A rumour heard earlier stays visibly disputed, but cannot outweigh two independent firsthand accounts.
    const decoy = s.cast.find((b) => b.slot === 'decoy');
    if (decoy) {
      const rumour = s.content.knowledge.find((k) => k.id === decoy.knowledgeIds[0])!.claimId;
      expect(p.rt.evidence.claimStatus(rumour)).toBe('disputed');
    }
    expect(p.rt.evidence.claimStatus(purpose)).toBe('corroborated');
    expect(p.rt.report(purpose, REPORT_ROLE)).toEqual({ ok: true, outcome: 'resolved', objectiveId: OBJ_REPORT });
    expect(p.rt.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');
  });

  it('benign variant: a no-threat run completes without any antagonist or prevention requirement', () => {
    const s = gen('benign-1', 'benign_meeting');
    expect(s.content.variants[0]!.assignments.every((a) => a.allegiance === 'civilian')).toBe(true);
    const p = play(s);
    p.tell('witness_a');
    p.tell(s.cast.some((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    p.tell('insider');
    p.tell('confirmer');
    expect(p.rt.report('claim_visitors_community_meeting', REPORT_ROLE)).toEqual({ ok: true, outcome: 'resolved', objectiveId: OBJ_REPORT });
    expect(p.rt.missions.missionStatus(SCENARIO_MISSION_ID)).toBe('complete');
  });

  it('a witness who steps out keeps identity and group; an independent alternative stays attainable', () => {
    // Find a seed where witness_b steps out (witness_c is then cast to cover corroboration).
    const s = Array.from({ length: 80 }, (_, i) => gen(`away-${i}`)).find((x) => x.cast.some((b) => b.slot === 'witness_c'))!;
    expect(s).toBeDefined();
    const b = s.cast.find((x) => x.slot === 'witness_b')!;
    const c = s.cast.find((x) => x.slot === 'witness_c')!;
    const p = play(s);
    p.tell('witness_a');
    p.w.availability[b.npcId] = 'away';
    p.rt.update();
    expect(p.status(OBJ_CORROBORATE)).toBe('active'); // not expired, not partial: still attainable
    const objective = s.content.missions[0]!.objectives.find((o) => o.id === OBJ_CORROBORATE)!;
    const options = resolveSources(objective, s.content.variants[0]!, s.content, (id) => p.w.availability[id] ?? 'available', p.rt.evidence.records());
    expect(options.kind === 'sources' && options.options.filter((o) => o.independent).map((o) => o.npcId)).toEqual(expect.arrayContaining([b.npcId, c.npcId]));
    // Even if they never come back, the independent alternative completes corroboration.
    p.w.availability[b.npcId] = 'gone';
    p.rt.update();
    expect(p.status(OBJ_CORROBORATE)).toBe('active');
    p.tell('witness_c');
    expect(p.status(OBJ_CORROBORATE)).toBe('resolved');
    // Same person, same knowledge and group on return: identity is the logical id, not the body.
    const again = gen(s.seed);
    expect(again.cast.find((x) => x.slot === 'witness_b')).toEqual(b);
  });
});
