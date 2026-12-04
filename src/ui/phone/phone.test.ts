import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CheckpointStore } from '../../core/checkpoint/CheckpointStore';
import { DIFFICULTY_PROFILES, type DifficultyLevel } from '../../core/difficulty/difficultyProfiles';
import { LocalizationService } from '../../core/i18n/LocalizationService';
import { TRANSLATIONS } from '../../core/i18n/translations';
import { MemoryStorage } from '../../core/settings/SettingsStore';
import { InvestigationRuntime } from '../../investigation/InvestigationRuntime';
import type { JournalObjectiveView, JournalView } from '../../investigation/journal';
import type { CastCandidate } from '../../investigation/ScenarioGenerator';
import { ScenarioSession } from '../../investigation/ScenarioSession';
import { OBJ_REPORT, REPORT_ROLE, type CastSlotId } from '../../investigation/scenarioPools';
import { asHTMLElement, installMockDocument, MockElement } from '../../testing/mockDom';
import { MAX_PHONE_MESSAGES, PhoneInbox, sanitisePhoneSnapshot } from './PhoneInbox';
import { PhonePanel } from './PhonePanel';
import { buildPhoneModel, type PhoneModel, type PhoneText } from './phoneModel';

// ---------------------------------------------------------------------------------------------------------------
// Rig: the game's investigation wiring without the scene (same opening population as the generator tests).
// ---------------------------------------------------------------------------------------------------------------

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

const CLOCK_START = 8 * 60 + 30;
const TIMING = { clockStartMinutes: CLOCK_START, closeMinutes: 14 * 60 + 30 };
const MILESTONES = [
  { id: 'polls_open', atMinutes: 8 * 60 + 30 },
  { id: 'midday', atMinutes: 12 * 60 + 30 },
  { id: 'pre_close', atMinutes: 14 * 60 },
  { id: 'polls_close', atMinutes: 14 * 60 + 30 },
];
const hasTextKey = (k: string) => k in TRANSLATIONS.en && k in TRANSLATIONS.pcm;
const SEED = 'cover-1';

function rig(difficulty: DifficultyLevel = 'medium') {
  const clock = { minutes: 9 * 60 + 30, seconds: 3600 };
  const people = openingCast(SEED);
  const runtime = new InvestigationRuntime({ clockMinutes: () => clock.minutes, availability: () => 'available' }, () => clock.seconds);
  const session = new ScenarioSession({ runtime, people: () => people, forceIntention: () => {}, timing: TIMING, hasTextKey });
  if (!session.begin(SEED, 'concern_near_close')) throw new Error('no scenario');
  session.activate();
  const g = session.generated!;
  const who = (slot: CastSlotId) => g.cast.find((b) => b.slot === slot)!;
  const roles = new Map([...people.candidates, ...people.officials].map((c) => [c.npcId, c.roleId]));
  const profile = DIFFICULTY_PROFILES[difficulty];
  const tell = (slot: CastSlotId, knowledgeId?: string) => {
    const b = who(slot);
    const k = knowledgeId ?? b.knowledgeIds[0]!;
    return runtime.handleDialogueDomain({ type: 'knowledge_disclosed', npcId: b.npcId, knowledgeId: k, eventId: `kd:${b.npcId}:${k}`, atSeconds: clock.seconds, scenarioRevision: runtime.scenarioState?.revision ?? 0 });
  };
  const journal = () => runtime.journal({ showOutdated: runtime.revisionVisible(profile.revisionDisclosure) });
  const model = (): PhoneModel =>
    buildPhoneModel({
      journal: journal(),
      guidance: profile.phoneGuidance,
      nowMinutes: clock.minutes,
      clockStartMinutes: CLOCK_START,
      milestones: MILESTONES,
      readinessBand: 'steady',
      roleOf: (id) => roles.get(id),
    });
  return { clock, runtime, session, g, who, tell, journal, model, profile };
}

/** Every string the phone would put on screen for this model, in one language. */
function rendered(model: PhoneModel, lang: 'en' | 'pcm'): string[] {
  const i18n = new LocalizationService(lang);
  const t = (x: PhoneText) => {
    const params: Record<string, string | number> = { ...(x.params ?? {}) };
    for (const [k, v] of Object.entries(x.keyParams ?? {})) params[k] = i18n.t(v);
    return i18n.t(x.key, params);
  };
  const texts: PhoneText[] = [];
  const walk = (v: unknown) => {
    if (!v || typeof v !== 'object') return;
    if (Array.isArray(v)) return v.forEach(walk);
    const o = v as Record<string, unknown>;
    if (typeof o.key === 'string' && Object.keys(o).every((k) => ['key', 'params', 'keyParams'].includes(k))) texts.push(o as unknown as PhoneText);
    else Object.values(o).forEach(walk);
  };
  walk(model);
  return texts.map(t);
}

/** Hidden ids and truth words that must never reach the screen. */
const FORBIDDEN = [/npc:/, /civ_\d/, /\bobj_/, /\bclaim_/, /\bknow_/, /antagonist/i, /concern_near_close/, /allegiance/i, /official_apo/, /\bmission_/];

function expectClean(strings: readonly string[]): void {
  for (const s of strings) {
    for (const f of FORBIDDEN) expect(s, `"${s}" matches ${f}`).not.toMatch(f);
    // An unresolved key renders as the key itself (e.g. "phone.x" or "inv.y").
    expect(s, `unresolved key "${s}"`).not.toMatch(/^(phone|inv)\.[a-z_.0-9]+$/);
  }
}

// ---------------------------------------------------------------------------------------------------------------

describe('phone model: missions, evidence, verification', () => {
  it('starts with the opening task, its leads and help; no evidence yet', () => {
    const r = rig();
    const m = r.model();
    expect(m.missions.length).toBe(1);
    expect(m.missions[0]!.current.map((o) => o.text.key)).toContain('inv.obj.hear_concern');
    expect(m.missions[0]!.current[0]!.leads.length).toBeGreaterThan(0);
    expect(m.evidence).toEqual([]);
    expect(m.help.map((h) => h.key)).toEqual(['phone.help.talk', 'phone.help.report', 'phone.help.local']);
    expect(m.readiness).toEqual({ key: 'phone.readiness.steady' });
  });

  it('corroboration moves the evidence from one account to confirmed, with role attribution and no ids', () => {
    const r = rig();
    r.tell('witness_a');
    let claim = r.model().evidence.find((c) => c.claim.key === 'inv.claim.visitors_asked_closing')!;
    expect(claim.status).toBe('unverified');
    expect(claim.sources.length).toBe(1);
    expect(claim.sources[0]!.who.key).toMatch(/^phone\.role\./);
    const second = r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b';
    r.clock.seconds += 600;
    r.tell(second as CastSlotId);
    claim = r.model().evidence.find((c) => c.claim.key === 'inv.claim.visitors_asked_closing')!;
    expect(claim.status).toBe('corroborated');
    expect(claim.statusText.key).toBe('phone.evidence.status.corroborated');
    expect(claim.sources.length).toBe(2);
    expect(claim.sources.map((s) => s.at)).toEqual(['09:30', '09:40']);
    // The corroborate objective is now history, marked done.
    const done = r.model().missions[0]!.history.find((o) => o.text.key === 'inv.obj.corroborate_visitors');
    expect(done?.status).toBe('resolved');
    for (const lang of ['en', 'pcm'] as const) expectClean(rendered(r.model(), lang));
  });

  it('a resolved report shows the official acknowledgement (what they said, not what they will do)', () => {
    const r = rig();
    r.tell('witness_a');
    r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    r.tell('insider');
    r.tell('confirmer');
    const claim = r.runtime.loadedContent.missions.flatMap((m) => m.objectives).find((o) => o.id === OBJ_REPORT)!.requirement.claimId;
    expect(r.runtime.report(claim, REPORT_ROLE).ok).toBe(true);
    const report = r.model().missions[0]!.history.find((o) => o.text.key === 'inv.obj.report_findings')!;
    expect(report.status).toBe('resolved');
    expect(report.acknowledgement).toEqual({ key: 'phone.ack.received' });
  });

  it('marks a closing deadline as soon within 30 minutes, and the timeline orders schedule, deadlines and discoveries', () => {
    const r = rig();
    r.tell('witness_a');
    r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    r.tell('insider'); // the report (which has a closing time) opens once the visitors are confirmed and the purpose known
    const withDeadline = () => r.model().missions[0]!.current.find((o) => o.closesAt);
    const o = withDeadline();
    expect(o).toBeDefined();
    expect(o!.closingSoon).toBe(false);
    const [hh, mm] = o!.closesAt!.split(':').map(Number);
    r.clock.minutes = hh! * 60 + mm! - 20;
    expect(withDeadline()!.closingSoon).toBe(true);
    const tl = r.model().timeline;
    expect(tl.map((t) => t.minutes)).toEqual([...tl.map((t) => t.minutes)].sort((a, b) => a - b));
    expect(tl.some((t) => t.kind === 'milestone' && t.text.key === 'phone.timeline.milestone.polls_close')).toBe(true);
    expect(tl.some((t) => t.kind === 'deadline')).toBe(true);
    expect(tl.filter((t) => t.kind === 'evidence').length).toBe(3);
  });
});

describe('phone model: difficulty changes guidance, never facts', () => {
  const facts = (m: PhoneModel) => ({
    missions: m.missions.map((x) => ({ status: x.status, current: x.current.map((o) => [o.text.key, o.status, o.closesAt]), history: x.history.map((o) => [o.text.key, o.status]) })),
    evidence: m.evidence.map((c) => [c.claim.key, c.status, c.sources.length]),
  });

  it('Easy: every lead, explicit steps with account count, status notes; Medium: leads and brief steps; Hard: one lead, no interpretation', () => {
    const levels = (['easy', 'medium', 'hard'] as const).map((d) => {
      const r = rig(d);
      r.tell('witness_a');
      return r.model();
    });
    const [easy, medium, hard] = levels as [PhoneModel, PhoneModel, PhoneModel];
    expect(facts(easy)).toEqual(facts(medium));
    expect(facts(medium)).toEqual(facts(hard));
    const corroborate = (m: PhoneModel) => m.missions[0]!.current.find((o) => o.text.key === 'inv.obj.corroborate_visitors')!;
    expect(corroborate(easy).steps).toEqual([{ key: 'phone.step.clear.confirm', params: { count: 1 } }]);
    expect(corroborate(medium).steps).toEqual([{ key: 'phone.step.standard.confirm' }]);
    expect(corroborate(hard).steps).toEqual([]);
    expect(corroborate(hard).leads.length).toBe(1);
    expect(corroborate(easy).leads.length).toBe(corroborate(medium).leads.length);
    expect(corroborate(easy).leads.length).toBeGreaterThanOrEqual(corroborate(hard).leads.length);
    expect(easy.evidence[0]!.note).toEqual({ key: 'phone.evidence.note.unverified' });
    expect(medium.evidence[0]!.note).toBeUndefined();
    expect(hard.evidence[0]!.note).toBeUndefined();
    // Essential help is the same on every level.
    expect(hard.help).toEqual(easy.help);
  });

  it('after a revision: Medium shows it at once; Hard shows the old plan until a contradicting account is found', () => {
    for (const d of ['medium', 'hard'] as const) {
      const r = rig(d);
      r.tell('witness_a');
      r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
      r.tell('insider');
      expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds)).toEqual({ ok: true, toVariantId: 'concern_near_close_revised' });
      const m = r.model();
      const purpose = [...m.missions[0]!.current, ...m.missions[0]!.history].find((o) => o.text.key === 'inv.obj.report_findings')!;
      const recheck = m.missions[0]!.current.find((o) => o.text.key === 'inv.obj.recheck_plans');
      const insiderClaim = m.evidence.find((c) => c.claim.key === 'inv.claim.disruption_near_close')!;
      if (d === 'medium') {
        expect(purpose.status).toBe('superseded');
        expect(recheck).toBeDefined();
        expect(insiderClaim.status).toBe('outdated');
      } else {
        // Exactly as before the revision: still open, with its lead, nothing new.
        expect(purpose.status).toBe('available');
        expect(purpose.leads.length).toBe(1);
        expect(recheck).toBeUndefined();
        expect(insiderClaim.status).toBe('unverified');
        // Discovering the contradiction (plans changed) makes it visible.
        r.tell('insider', 'know_insider_r1');
        const after = r.model();
        expect([...after.missions[0]!.history].find((o) => o.text.key === 'inv.obj.report_findings')!.status).toBe('superseded');
        // The account that revealed the change also completes the re-check; the revised report is now open.
        expect(after.missions[0]!.history.find((o) => o.text.key === 'inv.obj.recheck_plans')?.status).toBe('resolved');
        expect(after.missions[0]!.current.find((o) => o.text.key === 'inv.obj.report_revised')).toBeDefined();
        expect(after.evidence.find((c) => c.claim.key === 'inv.claim.disruption_near_close')!.status).toBe('outdated');
        expect(after.evidence.find((c) => c.claim.key === 'inv.claim.plans_changed')).toBeDefined();
      }
      for (const lang of ['en', 'pcm'] as const) expectClean(rendered(r.model(), lang));
    }
  });
});

describe('phone on Hard: a hidden revision changes nothing the player can see', () => {
  it('the whole phone model and the messages are identical before and after the revision, until a contradiction', () => {
    const r = rig('hard');
    const inbox = new PhoneInbox();
    r.tell('witness_a');
    r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    r.tell('insider');
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    const before = JSON.stringify(r.model());
    const messages = inbox.messages.length;
    expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds).ok).toBe(true);
    expect(JSON.stringify(r.model())).toBe(before);
    expect(inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds)).toEqual([]);
    expect(inbox.messages.length).toBe(messages);
    r.tell('insider', 'know_insider_r1');
    const revealed = inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds).map((m) => m.text.key);
    expect(revealed).toContain('phone.msg.evidence_outdated');
    expect(revealed).toContain('phone.msg.task_superseded');
  });
});

describe('phone on Hard: a revision before the report has opened', () => {
  const second = (r: ReturnType<typeof rig>) => (r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b') as CastSlotId;
  /** Each stage of progress before the report opens; the revision lands there. */
  const stages: [string, (r: ReturnType<typeof rig>) => void][] = [
    ['nothing learned', () => {}],
    ['one witness', (r) => r.tell('witness_a')],
    ['visitors confirmed, purpose unknown', (r) => (r.tell('witness_a'), r.tell(second(r)))],
    ['purpose known, visitors unconfirmed', (r) => (r.tell('witness_a'), r.tell('insider'))],
  ];
  for (const [name, progress] of stages) {
    it(`${name}: the not-yet-open report does not appear, and no message arrives`, () => {
      const r = rig('hard');
      const inbox = new PhoneInbox();
      progress(r);
      inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
      expect(r.model().missions[0]!.current.some((o) => o.text.key === 'inv.obj.report_findings')).toBe(false);
      const before = JSON.stringify(r.model());
      const count = inbox.messages.length;
      expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds).ok).toBe(true);
      expect(r.runtime.missions.statusOf(OBJ_REPORT)).toBe('superseded'); // superseded while still locked
      expect(JSON.stringify(r.model())).toBe(before);
      expect(inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds)).toEqual([]);
      expect(inbox.messages.length).toBe(count);
    });
  }

  it('like the game: syncing on every runtime change during the revision adds no message (no half-applied state escapes)', () => {
    for (const [, progress] of stages) {
      const r = rig('hard');
      const inbox = new PhoneInbox();
      progress(r);
      inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
      const count = inbox.messages.length;
      const seen: string[] = [];
      const off = r.runtime.events.on('changed', () => {
        seen.push(JSON.stringify(r.runtime.missions.statuses()));
        inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
      });
      expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds).ok).toBe(true);
      off();
      expect(seen.length).toBe(1); // announced once, after everything agrees
      expect(seen[0]).not.toContain('partial');
      expect(inbox.messages.length).toBe(count);
    }
  });

  it('the masked report opens when the player meets its prerequisites, as it would have without the revision', () => {
    const r = rig('hard');
    r.tell('witness_a');
    r.tell(second(r));
    expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds).ok).toBe(true);
    // In this run nobody holds the old purpose any more, so the player cannot open it without the contradiction:
    // the masked view keeps it hidden, and learning what changed reveals the revision instead.
    expect(r.model().missions[0]!.current.some((o) => o.text.key === 'inv.obj.report_findings')).toBe(false);
    r.tell('insider', 'know_insider_r1');
    const m = r.model();
    expect(m.missions[0]!.history.find((o) => o.text.key === 'inv.obj.report_findings')?.status).toBe('superseded');
  });

  it('a masked open report closes at its own time (no open task past its deadline)', () => {
    const r = rig('hard');
    r.tell('witness_a');
    r.tell(second(r));
    r.tell('insider');
    expect(r.session.requestRevision(r.clock.minutes, r.clock.seconds).ok).toBe(true);
    const closes = r.runtime.loadedContent.missions.flatMap((x) => x.objectives).find((o) => o.id === OBJ_REPORT)!.window!.closesAtMinutes!;
    r.clock.minutes = closes;
    const report = [...r.model().missions[0]!.current, ...r.model().missions[0]!.history].find((o) => o.text.key === 'inv.obj.report_findings')!;
    expect(report.status).toBe('expired');
    expect(report.leads).toEqual([]);
  });
});

describe('phone inbox: bounded, deduplicated, read state, persistence', () => {
  it('derives each fact once: new task, noted, confirmed; replays and re-syncs add nothing', () => {
    const r = rig();
    const inbox = new PhoneInbox();
    inbox.welcome(r.clock.seconds);
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    expect(inbox.messages.map((m) => m.text.key)).toEqual(['phone.msg.welcome', 'phone.msg.task_new']);
    r.tell('witness_a');
    r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    const keys = inbox.messages.map((m) => m.text.key);
    expect(keys).toContain('phone.msg.evidence_new');
    expect(keys).toContain('phone.msg.evidence_corroborated');
    expect(keys).toContain('phone.msg.task_resolved');
    const before = inbox.messages.length;
    for (let i = 0; i < 5; i++) inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    r.tell('witness_a'); // a replayed disclosure records nothing
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    expect(inbox.messages.length).toBe(before);
    expect(inbox.unreadCount).toBe(before);
    inbox.markAllRead();
    expect(inbox.unreadCount).toBe(0);
    for (const lang of ['en', 'pcm'] as const) {
      const i18n = new LocalizationService(lang);
      for (const m of inbox.messages) {
        const params: Record<string, string | number> = { ...(m.text.params ?? {}) };
        for (const [k, v] of Object.entries(m.text.keyParams ?? {})) params[k] = i18n.t(v);
        expectClean([i18n.t(m.text.key, params)]);
      }
    }
  });

  it('closing soon fires once per task; only chosen milestones make a message', () => {
    const r = rig();
    const inbox = new PhoneInbox();
    r.tell('witness_a');
    r.tell(r.g.cast.find((b) => b.slot === 'witness_c') ? 'witness_c' : 'witness_b');
    r.tell('insider');
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    const closes = r.journal().objectives.find((o) => (o.status === 'available' || o.status === 'active') && o.closesAtMinutes !== undefined)!.closesAtMinutes!;
    r.clock.minutes = closes - 10;
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    inbox.syncJournal(r.journal(), r.clock.minutes + 1, r.clock.seconds);
    expect(inbox.messages.filter((m) => m.kind === 'deadline').length).toBe(1);
    expect(inbox.milestone('polls_open', 0)).toEqual([]);
    expect(inbox.milestone('pre_close', 100).length).toBe(1);
    expect(inbox.milestone('pre_close', 200)).toEqual([]);
  });

  it('is bounded: the oldest messages drop off and never come back', () => {
    const inbox = new PhoneInbox();
    inbox.push(Array.from({ length: MAX_PHONE_MESSAGES + 10 }, (_, i) => ({ key: `k${i}`, kind: 'evidence' as const, text: { key: 'phone.msg.welcome' }, atSeconds: i })));
    expect(inbox.messages.length).toBe(MAX_PHONE_MESSAGES);
    expect(inbox.messages[0]!.key).toBe('k10');
    expect(inbox.push([{ key: 'k0', kind: 'evidence', text: { key: 'phone.msg.welcome' }, atSeconds: 1 }])).toEqual([]);
  });

  it('announces reading and silently seen keys so a save can capture them', () => {
    const inbox = new PhoneInbox();
    inbox.push([
      { key: 'm1', kind: 'task', text: { key: 'phone.msg.welcome' }, atSeconds: 1 },
      { key: 'm2', kind: 'task', text: { key: 'phone.msg.welcome' }, atSeconds: 2 },
    ]);
    const changes: ReturnType<PhoneInbox['snapshot']>[] = [];
    inbox.events.on('changed', () => changes.push(inbox.snapshot()));

    inbox.markAllRead();
    expect(changes).toHaveLength(1);
    expect(changes[0]!.messages.every((m) => m.read)).toBe(true);

    inbox.markAllRead(); // already all read: no change event
    expect(changes).toHaveLength(1);

    inbox.markSeen(['silent:task_open']);
    expect(changes).toHaveLength(2);
    expect(changes[1]!.seen).toContain('silent:task_open');

    inbox.markSeen(['silent:task_open']); // already seen: no change event
    expect(changes).toHaveLength(2);
  });

  it('announces one complete change after a journal sync that marks keys seen and adds messages', () => {
    const objective = (objectiveId: string, status: JournalObjectiveView['status']): JournalObjectiveView => ({
      objectiveId,
      missionId: 'mission',
      textKey: 'inv.obj.hear_concern',
      status,
      kind: 'find_out',
      accounts: 0,
    });
    const journal = (...objectives: JournalObjectiveView[]): JournalView => ({
      missions: [],
      clues: [],
      objectives,
      evidence: [],
      observations: [],
    });

    const inbox = new PhoneInbox();
    expect(inbox.syncJournal(journal(objective('obj_a', 'available')), 600, 100).map((m) => m.key)).toEqual(['obj:obj_a:open']);

    const changes: ReturnType<PhoneInbox['snapshot']>[] = [];
    inbox.events.on('changed', () => changes.push(inbox.snapshot()));

    // obj_a becomes active (silent) and obj_b appears (message): both must land before the single change event.
    const added = inbox.syncJournal(journal(objective('obj_a', 'active'), objective('obj_b', 'available')), 601, 101);
    expect(added.map((m) => m.key)).toEqual(['obj:obj_b:open']);
    expect(changes).toHaveLength(1);
    expect(changes[0]!.messages.map((m) => m.key)).toEqual(expect.arrayContaining(['obj:obj_a:open', 'obj:obj_b:open']));
    expect(changes[0]!.seen).toEqual(
      expect.arrayContaining(['obj:obj_a:available', 'obj:obj_a:active', 'obj:obj_b:available', 'obj:obj_b:open']),
    );
  });

  it('round-trips through a real checkpoint (Act 2 only) and refuses junk', () => {
    const r = rig();
    const inbox = new PhoneInbox();
    inbox.welcome(10);
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    inbox.markAllRead();
    r.tell('witness_a');
    inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
    const storage = new MemoryStorage();
    const store = new CheckpointStore({ storage });
    store.setPhoneProvider(() => inbox.snapshot());
    const base = { isAccredited: true, hasBallot: false, hasSelectedVote: true, hasVoted: true, spawnId: 'ballot_deposit_point' as const };
    expect(store.save({ act: 'act2_polling', phase: 'observe_polling', ...base })).toBe(true);
    const raw = JSON.parse(storage.getItem('election_day_checkpoint_v1')!);
    expect(JSON.stringify(raw.gameplay.phone)).not.toMatch(/party|ballotChoice|vote_choice/i);
    const reloaded = new CheckpointStore({ storage }).state!;
    const restored = new PhoneInbox();
    expect(restored.restore(reloaded.phone)).toBe(true);
    expect(restored.messages).toEqual(inbox.messages);
    expect(restored.unreadCount).toBe(inbox.unreadCount);
    // Nothing already said is said again after the reload.
    expect(restored.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds)).toEqual([]);
    // Act 1 saves never carry the phone.
    store.save({ phase: 'arrival', isAccredited: false, hasBallot: false, hasSelectedVote: false, hasVoted: false, spawnId: 'player_spawn' });
    expect(new CheckpointStore({ storage }).state!.phone).toBeUndefined();
    // Junk is dropped: wrong version, non-phone text keys, bad params.
    expect(sanitisePhoneSnapshot({ version: 2, messages: [], seen: [] })).toBeNull();
    const cleaned = sanitisePhoneSnapshot({
      version: 1,
      messages: [
        { key: 'a', kind: 'task', text: { key: 'phone.msg.welcome' }, atSeconds: 1, read: true },
        { key: 'b', kind: 'task', text: { key: 'party.choice' }, atSeconds: 1 },
        { key: 'c', kind: 'nope', text: { key: 'phone.msg.welcome' }, atSeconds: 1 },
        { key: 'd', kind: 'task', text: { key: 'phone.msg.welcome', params: { x: { y: 1 } } }, atSeconds: 1 },
      ],
      seen: ['a', 7],
    })!;
    expect(cleaned.messages.map((m) => m.key)).toEqual(['a']);
    expect(cleaned.seen).toEqual(['a']);
  });

  it('prime marks what is already known as said, without messages (older saves)', () => {
    const r = rig();
    r.tell('witness_a');
    const inbox = new PhoneInbox();
    inbox.prime(r.journal(), r.clock.minutes);
    expect(inbox.messages).toEqual([]);
    expect(inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds)).toEqual([]);
  });
});

// ---------------------------------------------------------------------------------------------------------------
// Panel: controls, focus and input leakage (mock DOM)
// ---------------------------------------------------------------------------------------------------------------

type KeyEv = { type: 'keydown'; code: string; key: string; repeat?: boolean; target?: unknown; prevented: boolean; stopped: boolean; preventDefault(): void; stopImmediatePropagation(): void };
const key = (code: string, k: string): KeyEv => ({
  type: 'keydown',
  code,
  key: k,
  prevented: false,
  stopped: false,
  preventDefault() {
    this.prevented = true;
  },
  stopImmediatePropagation() {
    this.stopped = true;
  },
});

describe('phone panel', () => {
  let uninstall: () => void;
  let win: MockElement;
  let hud: MockElement;
  beforeEach(() => {
    uninstall = installMockDocument();
    win = new MockElement('window');
    hud = new MockElement('div');
  });
  afterEach(() => uninstall());

  function panel(opts: { canOpen?: () => boolean; lang?: 'en' | 'pcm' } = {}) {
    const r = rig();
    const inbox = new PhoneInbox();
    const i18n = new LocalizationService(opts.lang ?? 'en');
    const openChanges: boolean[] = [];
    const p = new PhonePanel({
      parent: asHTMLElement(hud),
      i18n,
      inbox,
      model: () => r.model(),
      clockStartMinutes: CLOCK_START,
      canOpen: opts.canOpen ?? (() => true),
      onOpenChange: (o) => openChanges.push(o),
      keyTarget: win as unknown as Window,
    });
    return { r, inbox, i18n, p, openChanges };
  }

  it('is hidden and inert until Act 2 makes it available', () => {
    const { p } = panel();
    const ev = key('KeyP', 'p');
    win.dispatchEvent(ev);
    expect(p.isOpen).toBe(false);
    expect(ev.stopped).toBe(false);
    expect(hud.find('phone-button')!.style.display).toBe('none');
  });

  it('P opens, number keys switch tabs without leaking, Esc closes; the open state is reported for locking', () => {
    const { p, openChanges } = panel();
    p.setAvailable(true);
    const open = key('KeyP', 'p');
    win.dispatchEvent(open);
    expect(p.isOpen).toBe(true);
    expect(open.stopped).toBe(true);
    expect(openChanges).toEqual([true]);
    expect(hud.find('phone-backdrop')!.style.display).toBe('flex');
    const two = key('Digit2', '2');
    win.dispatchEvent(two);
    expect(p.currentTab).toBe('evidence');
    expect(two.stopped).toBe(true); // never reaches a conversation card behind the phone
    const esc = key('Escape', 'Escape');
    win.dispatchEvent(esc);
    expect(p.isOpen).toBe(false);
    expect(esc.stopped).toBe(true); // a conversation behind is not cancelled by the same key
    expect(openChanges).toEqual([true, false]);
    // Closed: number keys and Escape pass through untouched (to the conversation card, if any).
    const one = key('Digit1', '1');
    win.dispatchEvent(one);
    expect(one.stopped).toBe(false);
  });

  it('does not open while a full-screen card is up, and the button toggles', () => {
    let blocked = true;
    const { p } = panel({ canOpen: () => !blocked });
    p.setAvailable(true);
    win.dispatchEvent(key('KeyP', 'p'));
    expect(p.isOpen).toBe(false);
    blocked = false;
    hud.find('phone-button')!.dispatchEvent({ type: 'click' });
    expect(p.isOpen).toBe(true);
    hud.find('phone-button')!.dispatchEvent({ type: 'click' });
    expect(p.isOpen).toBe(false);
  });

  it('renders evidence and messages in both languages without hidden ids; showing messages marks them read', () => {
    for (const lang of ['en', 'pcm'] as const) {
      const { r, p, inbox } = panel({ lang });
      p.setAvailable(true);
      r.tell('witness_a');
      inbox.welcome(r.clock.seconds);
      inbox.syncJournal(r.journal(), r.clock.minutes, r.clock.seconds);
      expect(hud.find('phone-badge')!.textContent).toBe(String(inbox.unreadCount));
      expect(hud.find('phone-toast')!.style.display).toBe('');
      p.open('evidence');
      const evidenceText = hud.find('phone-body')!.allText();
      expect(evidenceText.join(' ')).toContain(new LocalizationService(lang).t('inv.claim.visitors_asked_closing'));
      expectClean(hud.find('phone-sheet')!.allText());
      p.setTab('messages');
      expect(inbox.unreadCount).toBe(0);
      expect(hud.find('phone-message')!.classList.contains('unread')).toBe(true); // marks stay until the tab is left
      expectClean(hud.find('phone-sheet')!.allText());
      p.reset();
      expect(p.isOpen).toBe(false);
      expect(p.currentTab).toBe('missions');
      p.dispose();
      hud.children = [];
    }
  });

  it('dispose removes the key listener and its DOM', () => {
    const { p } = panel();
    const before = win.listenerCount();
    p.dispose();
    expect(win.listenerCount()).toBe(before - 1);
    expect(hud.children.length).toBe(0);
  });
});
