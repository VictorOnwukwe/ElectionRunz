import { describe, expect, it } from 'vitest';
import { TRANSLATIONS } from '../core/i18n/translations';
import { COVER_SAFE_INTENTS, DIALOGUE_EXIT, type DialogueGraph, type InvestigationContent, type InvestigationDomainEvent, type NpcAvailability, type ObjectiveStatus } from '../investigation/contracts';
import { EXAMPLE_INVESTIGATION } from '../investigation/fixtures/exampleInvestigation';
import { validateInvestigationContent } from '../investigation/validateInvestigation';
import type { CrowdMoodState } from '../election/mood/crowdMoodTypes';
import { BASIC_DIALOGUE, BASIC_DIALOGUE_ID, DIALOGUE_GRAPHS } from './dialogueContent';
import { DialogueEngine, DEFER_KEYS, type DialogueEndReason, type DialogueWorld } from './DialogueEngine';
import { MAX_FAMILIARITY } from './SocialMemory';
import { NPC_ROUTINES } from '../npc/NpcRoster';

class FakeWorld implements DialogueWorld {
  availabilityOf: Record<string, NpcAvailability> = {};
  personalityOf: Record<string, string> = {};
  roleOf: Record<string, string> = {};
  queueNow: 'quiet' | 'steady' | 'long' | 'closed' = 'steady';
  knowledge = new Set<string>(); // "npc|knowledge"
  objectives: Record<string, ObjectiveStatus> = {};
  moodNow: CrowdMoodState = 'calm';
  minutes = 600;
  availability(id: string) { return this.availabilityOf[id] ?? 'available'; }
  personality(id: string) { return this.personalityOf[id]; }
  role(id: string) { return this.roleOf[id] ?? 'voter'; }
  queueState() { return this.queueNow; }
  mood() { return this.moodNow; }
  knows(npc: string, k: string) { return this.knowledge.has(`${npc}|${k}`); }
  evidenceAtLeast() { return false; }
  objectiveStatus(id: string) { return this.objectives[id]; }
  clockMinutes() { return this.minutes; }
  atSeconds() { return 100; }
  scenarioRevision() { return 0; }
}

const fixtureGraph = (id: string) => EXAMPLE_INVESTIGATION.dialogues.find((g) => g.id === id)!;

/** A leak-free knowledge graph: the menu never depends on whether the NPC knows. */
const ASK: DialogueGraph = {
  id: 'dlg_ask',
  entryNodeId: 'n_a',
  nodes: [
    {
      id: 'n_a',
      lineKey: 'k.a',
      choices: [
        { id: 'c_ask', intent: 'investigation', textKey: 'k.ask', effects: [{ kind: 'disclose', knowledgeId: 'know_x' }, { kind: 'trust', delta: 1 }], next: 'n_told', withheldNext: 'n_dunno' },
        { id: 'c_bye', intent: 'greeting', textKey: 'k.bye', next: DIALOGUE_EXIT },
      ],
    },
    { id: 'n_told', lineKey: 'k.told', choices: [{ id: 'c_ok', intent: 'greeting', textKey: 'k.ok', next: DIALOGUE_EXIT }] },
    { id: 'n_dunno', lineKey: 'k.dunno', choices: [{ id: 'c_ok', intent: 'greeting', textKey: 'k.ok', next: DIALOGUE_EXIT }] },
  ],
};

function rig(graphs: readonly DialogueGraph[] = [...DIALOGUE_GRAPHS, fixtureGraph('dlg_vendor_stall'), fixtureGraph('dlg_lingering_voter'), ASK]) {
  const world = new FakeWorld();
  const engine = new DialogueEngine({ graphs, world });
  const domain: InvestigationDomainEvent[] = [];
  const ended: DialogueEndReason[] = [];
  const objectives: string[] = [];
  const changed: string[] = [];
  engine.events.on('domain', (e) => domain.push(e.event));
  engine.events.on('ended', (e) => ended.push(e.reason));
  engine.events.on('objectiveRequested', (e) => objectives.push(`${e.objectiveId}:${e.status}`));
  engine.events.on('changed', (e) => changed.push(e.view.nodeId));
  return { world, engine, domain, ended, objectives, changed };
}
const ids = (e: DialogueEngine) => e.view()!.choices.map((c) => c.id);

describe('DialogueEngine: lock and start', () => {
  it('allows one conversation at a time and releases the lock on exit', () => {
    const { engine, ended } = rig();
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID)).toEqual({ ok: true, resumed: false });
    expect(engine.isActive).toBe(true);
    expect(engine.start('npc_b', BASIC_DIALOGUE_ID)).toEqual({ ok: false, reason: 'busy_conversation' });
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID).ok).toBe(true); // idempotent for the same talk
    engine.choose('c_bye');
    expect(engine.view()!.nodeId).toBe('n_farewell'); // a farewell line, then one last confirmation
    engine.choose('c_leave');
    expect(engine.isActive).toBe(false);
    expect(ended).toEqual(['completed']);
    expect(engine.start('npc_b', BASIC_DIALOGUE_ID).ok).toBe(true);
  });

  it('refuses an unknown dialogue without opening anything', () => {
    const { engine } = rig();
    expect(engine.start('npc_a', 'dlg_missing')).toEqual({ ok: false, reason: 'unknown_dialogue' });
    expect(engine.isActive).toBe(false);
  });

  it.each(['busy', 'private', 'away', 'gone'] as const)('a %s NPC gets a brief acknowledgement, no conversation, no effects', (state) => {
    const { engine, world, domain } = rig();
    world.availabilityOf.npc_a = state;
    const deferred: string[] = [];
    engine.events.on('deferred', (e) => deferred.push(e.deferKey));
    expect(engine.start('npc_a', 'dlg_lingering_voter')).toEqual({ ok: false, reason: 'deferred', deferKey: DEFER_KEYS[state] });
    expect(engine.isActive).toBe(false); // a busy official is never held up by a conversation lock
    expect(deferred).toEqual([DEFER_KEYS[state]]);
    expect(domain).toEqual([]);
  });
});

describe('DialogueEngine: branches and effects', () => {
  it('same NPC state, different choices: different paths; trust applies once', () => {
    const a = rig();
    a.engine.start('npc_a', 'dlg_vendor_stall');
    a.engine.choose('c_small_talk');
    expect(a.engine.view()!.nodeId).toBe('n_small_talk');
    expect(a.engine.trustOf('npc_a')).toBe(0);

    const b = rig();
    b.world.objectives.obj_hear_concern = 'active';
    b.engine.start('npc_a', 'dlg_vendor_stall');
    expect(ids(b.engine)).toEqual(['c_small_talk', 'c_ask_visitors', 'c_bye']);
    b.engine.choose('c_ask_visitors');
    b.engine.choose('c_stop'); // respectful stop: +1 trust, exits
    expect(b.engine.trustOf('npc_a')).toBe(1);
    // Talk again and repeat the same choice: navigation works, trust does not grow.
    b.engine.start('npc_a', 'dlg_vendor_stall');
    b.engine.choose('c_ask_visitors');
    b.engine.choose('c_stop');
    expect(b.engine.trustOf('npc_a')).toBe(1);
  });

  it('trust is bounded and each step is capped', () => {
    const g: DialogueGraph = { id: 'dlg_t', entryNodeId: 'n', nodes: [{ id: 'n', lineKey: 'k', choices: [
      { id: 'c_big', intent: 'greeting', textKey: 'k', effects: [{ kind: 'trust', delta: 99 }], next: 'n2' }, { id: 'c_bye', intent: 'greeting', textKey: 'k', next: DIALOGUE_EXIT }] },
      { id: 'n2', lineKey: 'k', choices: [{ id: 'c_big2', intent: 'greeting', textKey: 'k', effects: [{ kind: 'trust', delta: 99 }], next: 'n3' }] },
      { id: 'n3', lineKey: 'k', choices: [{ id: 'c_big3', intent: 'greeting', textKey: 'k', effects: [{ kind: 'trust', delta: 99 }], next: 'n4' }] },
      { id: 'n4', lineKey: 'k', choices: [{ id: 'c_big4', intent: 'greeting', textKey: 'k', effects: [{ kind: 'trust', delta: 99 }], next: DIALOGUE_EXIT }] }] };
    const { engine } = rig([g]);
    engine.start('n', 'dlg_t');
    engine.choose('c_big');
    expect(engine.trustOf('n')).toBe(2);
    engine.choose('c_big2');
    engine.choose('c_big3');
    engine.choose('c_big4');
    expect(engine.trustOf('n')).toBe(5);
  });

  it('a sensitive choice emits one cover signal; repeating it cannot farm more', () => {
    const { engine, domain } = rig();
    for (let i = 0; i < 3; i++) {
      engine.start('npc_a', 'dlg_lingering_voter');
      engine.choose('c_share_concern');
      engine.choose('c_bye');
    }
    expect(domain.filter((e) => e.type === 'cover_signal')).toHaveLength(1);
  });

  it('greetings, small talk and polling questions never emit a cover signal, even if bad content tries', () => {
    const bad: DialogueGraph = { id: 'dlg_bad', entryNodeId: 'n', nodes: [{ id: 'n', lineKey: 'k', choices: [
      ...COVER_SAFE_INTENTS.map((intent, i) => ({ id: `c_${i}`, intent, textKey: 'k', effects: [{ kind: 'cover_signal' as const, weight: 3 }], next: 'n' })),
      { id: 'c_bye', intent: 'greeting' as const, textKey: 'k', next: DIALOGUE_EXIT }] }] };
    const { engine, domain } = rig([bad]);
    engine.start('npc_a', 'dlg_bad');
    COVER_SAFE_INTENTS.forEach((_, i) => engine.choose(`c_${i}`));
    expect(domain).toEqual([]);
  });

  it('the shipped basic dialogue can be walked entirely without any domain event', () => {
    const { engine, domain, objectives } = rig();
    engine.start('npc_a', BASIC_DIALOGUE_ID);
    for (const c of ['c_hello', 'c_back', 'c_line', 'c_back', 'c_place', 'c_back', 'c_bye', 'c_leave']) expect(engine.choose(c)).toBe(true);
    expect(engine.isActive).toBe(false);
    expect(domain).toEqual([]);
    expect(objectives).toEqual([]);
  });

  it('set_objective is requested once per choice', () => {
    const g: DialogueGraph = { id: 'dlg_o', entryNodeId: 'n', nodes: [{ id: 'n', lineKey: 'k', choices: [
      { id: 'c_o', intent: 'investigation', textKey: 'k', effects: [{ kind: 'set_objective', objectiveId: 'obj_1', status: 'active' }], next: DIALOGUE_EXIT }] }] };
    const { engine, objectives } = rig([g]);
    engine.start('n', 'dlg_o');
    engine.choose('c_o');
    engine.start('n', 'dlg_o');
    engine.choose('c_o');
    expect(objectives).toEqual(['obj_1:active']);
  });
});

describe('DialogueEngine: knowledge is never revealed by an NPC who lacks it', () => {
  it('knowing and ignorant NPCs show the same menu; only the knower discloses, once', () => {
    const { engine, world, domain } = rig();
    world.knowledge.add('npc_knows|know_x');
    engine.start('npc_knows', 'dlg_ask');
    const menuKnows = ids(engine);
    engine.choose('c_ask');
    expect(engine.view()!.nodeId).toBe('n_told');
    engine.choose('c_ok');

    engine.start('npc_ignorant', 'dlg_ask');
    expect(ids(engine)).toEqual(menuKnows);
    engine.choose('c_ask');
    expect(engine.view()!.nodeId).toBe('n_dunno');
    engine.choose('c_ok');

    expect(domain).toEqual([expect.objectContaining({ type: 'knowledge_disclosed', npcId: 'npc_knows', knowledgeId: 'know_x' })]);
    // Asking the knower again can never disclose twice.
    engine.start('npc_knows', 'dlg_ask');
    engine.choose('c_ask');
    expect(domain).toHaveLength(1);
  });

  it('the ignorant NPC still earns the respectful-asking trust only once, and no knowledge event', () => {
    const { engine, domain } = rig();
    engine.start('npc_ignorant', 'dlg_ask');
    engine.choose('c_ask');
    expect(engine.trustOf('npc_ignorant')).toBe(1);
    expect(domain).toEqual([]);
  });
});

describe('DialogueEngine: closing topics and visibility', () => {
  it('a used investigative choice is no longer offered, but the player can always leave', () => {
    const { engine, world } = rig();
    world.knowledge.add('n|know_x');
    engine.start('n', 'dlg_ask');
    engine.choose('c_ask');
    engine.choose('c_ok');
    engine.start('n', 'dlg_ask');
    expect(ids(engine)).toEqual(['c_bye']);
  });

  it('evaluates personality, mood, prior conversation, trust and the clock', () => {
    const g: DialogueGraph = { id: 'dlg_c', entryNodeId: 'n', nodes: [{ id: 'n', lineKey: 'k', choices: [
      { id: 'c_warm', intent: 'small_talk', textKey: 'k', conditions: [{ kind: 'personality_is', personalityIds: ['warm'] }], next: 'n' },
      { id: 'c_calm', intent: 'small_talk', textKey: 'k', conditions: [{ kind: 'mood_at_most', mood: 'concerned' }], next: 'n' },
      { id: 'c_again', intent: 'small_talk', textKey: 'k', conditions: [{ kind: 'choice_taken', choiceId: 'c_hi' }], next: 'n' },
      { id: 'c_trust', intent: 'small_talk', textKey: 'k', conditions: [{ kind: 'trust_at_least', value: 1 }], next: 'n' },
      { id: 'c_late', intent: 'small_talk', textKey: 'k', conditions: [{ kind: 'clock_after', minutes: 700 }, { kind: 'not', condition: { kind: 'personality_is', personalityIds: ['direct'] } }], next: 'n' },
      { id: 'c_hi', intent: 'greeting', textKey: 'k', effects: [{ kind: 'trust', delta: 1 }], next: 'n' },
      { id: 'c_bye', intent: 'greeting', textKey: 'k', next: DIALOGUE_EXIT }] }] };
    // (More than four choices: this synthetic graph is for engine logic only, not validated content.)
    const { engine, world } = rig([g]);
    world.personalityOf.n = 'warm';
    engine.start('n', 'dlg_c');
    expect(ids(engine)).toEqual(['c_warm', 'c_calm', 'c_hi', 'c_bye']);
    engine.choose('c_hi');
    expect(ids(engine)).toEqual(['c_warm', 'c_calm', 'c_again', 'c_trust', 'c_hi', 'c_bye']);
    world.moodNow = 'anxious';
    world.minutes = 701;
    engine.update();
    expect(ids(engine)).toEqual(['c_warm', 'c_again', 'c_trust', 'c_late', 'c_hi', 'c_bye']);
    world.personalityOf.n = 'direct';
    expect(ids(engine)).toEqual(['c_again', 'c_trust', 'c_hi', 'c_bye']);
  });

  it('ignores a stale or hidden choice press', () => {
    const { engine } = rig();
    engine.start('npc_a', 'dlg_vendor_stall');
    expect(engine.choose('c_ask_visitors')).toBe(false); // objective not yet available: hidden
    expect(engine.choose('c_nope')).toBe(false);
    expect(engine.view()!.nodeId).toBe('n_greet');
    expect(rig().engine.choose('c_bye')).toBe(false); // nothing open
  });

  it('re-announces the node when the world changes mid-conversation (phase / mission change)', () => {
    const { engine, world, changed } = rig();
    engine.start('npc_a', 'dlg_vendor_stall');
    const before = changed.length;
    world.objectives.obj_hear_concern = 'active';
    engine.update();
    expect(changed.length).toBe(before + 1);
    expect(ids(engine)).toContain('c_ask_visitors');
    engine.update();
    expect(changed.length).toBe(before + 1); // no spam
  });
});

describe('DialogueEngine: interruption and recovery', () => {
  it('walk-away mid-dialogue releases the lock and resumes at the same node next time', () => {
    const { engine, ended } = rig();
    engine.start('npc_a', BASIC_DIALOGUE_ID);
    engine.choose('c_line');
    engine.cancel('walked_away');
    expect(engine.isActive).toBe(false);
    expect(ended).toEqual(['walked_away']);
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID)).toEqual({ ok: true, resumed: true });
    expect(engine.view()!.nodeId).toBe('n_line');
    expect(engine.start('npc_b', BASIC_DIALOGUE_ID).ok).toBe(false); // lock held again
    engine.choose('c_bye'); // farewell node, and completing it leaves nothing to resume
    expect(engine.view()!.nodeId).toBe('n_farewell');
    engine.choose('c_leave');
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID)).toEqual({ ok: true, resumed: false });
  });

  it('cancelling at the entry node leaves nothing to resume; resume can be declined', () => {
    const { engine } = rig();
    engine.start('npc_a', BASIC_DIALOGUE_ID);
    engine.cancel('user');
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID)).toEqual({ ok: true, resumed: false });
    engine.choose('c_line');
    engine.cancel('user');
    expect(engine.start('npc_a', BASIC_DIALOGUE_ID, { resume: false })).toEqual({ ok: true, resumed: false });
  });

  it('closes when the NPC leaves or goes private, but not when merely busy', () => {
    const { engine, world, ended } = rig();
    engine.start('npc_a', BASIC_DIALOGUE_ID);
    world.availabilityOf.npc_a = 'busy';
    engine.update();
    expect(engine.isActive).toBe(true);
    world.availabilityOf.npc_a = 'gone';
    engine.update();
    expect(engine.isActive).toBe(false);
    expect(ended).toEqual(['npc_unavailable']);
    // A different NPC can be talked to straight away.
    expect(engine.start('npc_b', BASIC_DIALOGUE_ID).ok).toBe(true);
  });

  it('reset closes the conversation and forgets trust, memory and processed effects', () => {
    const { engine, world, domain, ended } = rig();
    world.knowledge.add('n|know_x');
    engine.start('n', 'dlg_ask');
    engine.choose('c_ask');
    expect(engine.trustOf('n')).toBe(1);
    engine.cancel('user');
    engine.reset();
    expect(engine.trustOf('n')).toBe(0);
    expect(engine.hasTaken('n', 'c_ask')).toBe(false);
    engine.start('n', 'dlg_ask');
    expect(engine.view()!.nodeId).toBe('n_a'); // no resume after reset
    engine.choose('c_ask');
    expect(domain).toHaveLength(2); // a new run may disclose again
    engine.reset();
    expect(engine.isActive).toBe(false);
    expect(ended).toEqual(['user', 'reset']);
  });

  it('snapshot and restore round-trip remembered state, not an open conversation, and drop junk', () => {
    const a = rig();
    a.world.knowledge.add('n|know_x');
    a.engine.start('n', 'dlg_ask');
    a.engine.choose('c_ask');
    a.engine.choose('c_ok');
    const snap = JSON.parse(JSON.stringify(a.engine.snapshot()));

    const b = rig();
    b.world.knowledge.add('n|know_x');
    b.engine.start('x', BASIC_DIALOGUE_ID);
    b.engine.restore(snap);
    expect(b.engine.isActive).toBe(false);
    expect(b.engine.trustOf('n')).toBe(1);
    expect(b.engine.hasTaken('n', 'c_ask')).toBe(true);
    b.engine.start('n', 'dlg_ask');
    b.engine.choose('c_bye');
    // Reloading cannot replay an already-applied disclosure.
    b.engine.start('n', 'dlg_ask');
    b.engine.choose('c_ask');
    expect(b.domain).toEqual([]);

    const c = rig();
    c.engine.restore({ trust: { n: Number.NaN, m: 99 }, taken: { n: [1, 'ok'] as never }, resume: { k: 5 as never }, processedEventIds: [3 as never] });
    expect(c.engine.trustOf('n')).toBe(0);
    expect(c.engine.trustOf('m')).toBe(5);
    expect(c.engine.hasTaken('n', 'ok')).toBe(true);
    c.engine.restore(undefined);
    expect(c.engine.trustOf('m')).toBe(0);
  });
});

describe('dialogue content', () => {
  const bundle = (dialogues: readonly DialogueGraph[]): InvestigationContent => ({ npcs: [], claims: [], knowledge: [], variants: [], missions: [], dialogues });

  it.each(['en', 'pcm'] as const)('the shipped graphs validate and every key exists in %s', (lang) => {
    const dict = TRANSLATIONS[lang] as Record<string, string>;
    expect(validateInvestigationContent(bundle(DIALOGUE_GRAPHS), { hasTextKey: (k) => k in dict })).toEqual([]);
    for (const k of Object.keys(DEFER_KEYS).map((s) => DEFER_KEYS[s as keyof typeof DEFER_KEYS])) expect(dict[k]).toBeTruthy();
    expect(dict['dialogue.leave']).toBeTruthy();
    expect(dict['dialogue.hint']).toBeTruthy();
  });

  it('shipped dialogue uses only cover-safe intents and has no effects', () => {
    for (const n of BASIC_DIALOGUE.nodes) for (const c of n.choices) {
      expect(COVER_SAFE_INTENTS).toContain(c.intent);
      expect(c.effects ?? []).toEqual([]);
    }
  });

  it('English and Pidgin lines differ (no untranslated copy)', () => {
    const en = TRANSLATIONS.en as Record<string, string>;
    const pcm = TRANSLATIONS.pcm as Record<string, string>;
    for (const n of BASIC_DIALOGUE.nodes) {
      expect(pcm[n.lineKey]).toBeTruthy();
      expect(pcm[n.lineKey]).not.toBe(en[n.lineKey]);
      for (const variant of n.lineVariants ?? []) {
        expect(pcm[variant.textKey]).toBeTruthy();
        expect(pcm[variant.textKey]).not.toBe(en[variant.textKey]);
      }
    }
  });

  it('every spawned human role has its own casual phrasing somewhere', () => {
    const covered = new Set<string>();
    for (const n of BASIC_DIALOGUE.nodes) {
      for (const variant of n.lineVariants ?? []) {
        for (const condition of variant.conditions ?? []) {
          if (condition.kind === 'role_is') for (const id of condition.roleIds) covered.add(id);
          if (condition.kind === 'not' && condition.condition.kind === 'role_is') for (const id of condition.condition.roleIds) covered.add(id);
        }
      }
    }
    for (const role of Object.keys(NPC_ROUTINES)) expect(covered.has(role), `role ${role} has no casual line`).toBe(true);
  });

  it('the library has the reviewed bilingual size and never reaches for an effect', () => {
    const lineCount = BASIC_DIALOGUE.nodes.reduce((n, node) => n + 1 + (node.lineVariants ?? []).length, 0);
    expect(lineCount).toBeGreaterThanOrEqual(30);
    expect(lineCount).toBeLessThanOrEqual(50);
    for (const node of BASIC_DIALOGUE.nodes) {
      for (const choice of node.choices) {
        expect(COVER_SAFE_INTENTS).toContain(choice.intent);
        expect(choice.effects ?? []).toEqual([]);
      }
    }
  });

  it('the validator checks line-variant text keys and conditions', () => {
    const codes = (g: DialogueGraph, hasTextKey?: (k: string) => boolean) => validateInvestigationContent(bundle([g]), { hasTextKey }).map((i) => i.code);
    const badVariant: DialogueGraph = {
      ...BASIC_DIALOGUE,
      nodes: BASIC_DIALOGUE.nodes.map((n) =>
        n.id === 'n_greet' ? { ...n, lineVariants: [{ textKey: 'dialogue.casual.does_not_exist', conditions: [{ kind: 'familiarity_at_least', value: 1 }] }] } : n,
      ),
    };
    expect(codes(badVariant, (k) => k !== 'dialogue.casual.does_not_exist')).toContain('missing_text_key');
    // A malformed reference inside a variant condition is caught like any other condition.
    const badCondition: DialogueGraph = {
      ...badVariant,
      nodes: badVariant.nodes.map((n) =>
        n.id === 'n_greet' && n.lineVariants
          ? { ...n, lineVariants: n.lineVariants.map((v) => ({ ...v, textKey: 'dialogue.casual.greet.fallback', conditions: [{ kind: 'npc_knows', knowledgeId: 'unknown' }] })) }
          : n,
      ),
    };
    expect(codes(badCondition)).toContain('missing_ref');
  });

  it('the validator catches dead ends, unreachable branches, dangling and unknown text keys', () => {
    const codes = (g: DialogueGraph, hasTextKey?: (k: string) => boolean) => validateInvestigationContent(bundle([g]), { hasTextKey }).map((i) => i.code);
    const loop: DialogueGraph = { id: 'dlg_l', entryNodeId: 'n', nodes: [{ id: 'n', lineKey: 'k', choices: [{ id: 'c', intent: 'greeting', textKey: 'k', next: 'n' }] }] };
    expect(codes(loop)).toContain('dialogue_no_exit_path');
    const orphan: DialogueGraph = { ...BASIC_DIALOGUE, nodes: [...BASIC_DIALOGUE.nodes, { id: 'n_orphan', lineKey: 'dialogue.basic.greet', choices: [{ id: 'c_bye', intent: 'greeting', textKey: 'dialogue.common.bye', next: DIALOGUE_EXIT }] }] };
    expect(codes(orphan)).toContain('dialogue_unreachable_node');
    const dangling: DialogueGraph = { ...ASK, nodes: ASK.nodes.map((n) => (n.id === 'n_a' ? { ...n, choices: n.choices.map((c) => (c.id === 'c_ask' ? { ...c, withheldNext: 'n_gone' } : c)) } : n)) };
    expect(codes(dangling)).toContain('missing_ref');
    expect(codes(BASIC_DIALOGUE, () => false)).toContain('missing_text_key');
    // A branch only reachable through the withheld route still counts as reachable.
    const onlyWithheld: DialogueGraph = { ...ASK, nodes: ASK.nodes.map((n) => (n.id === 'n_a' ? { ...n, choices: n.choices.map((c) => (c.id === 'c_ask' ? { ...c, next: 'n_told' } : c)) } : n)) };
    expect(codes(onlyWithheld)).not.toContain('dialogue_unreachable_node');
  });
});

describe('DialogueEngine: casual variety and bounded social memory', () => {
  const menuOf = (engine: DialogueEngine) => engine.view()!.choices.map((c) => c.id).join(',');

  it('phrases the opening line by role, queue, clock and familiarity without changing the menu', () => {
    const menus = new Set<string>();
    const opening = (setup: (w: FakeWorld) => void = () => {}) => {
      const r = rig();
      setup(r.world);
      r.engine.start('npc_a', BASIC_DIALOGUE_ID);
      menus.add(menuOf(r.engine));
      return r.engine.view()!.lineKey;
    };
    expect(opening((w) => { w.roleOf.npc_a = 'vendor'; })).toBe('dialogue.casual.greet.vendor');
    expect(opening((w) => { w.roleOf.npc_a = 'observer'; })).toBe('dialogue.casual.greet.observer');
    expect(opening((w) => { w.queueNow = 'long'; })).toBe('dialogue.casual.greet.queue_long');
    expect(opening((w) => { w.minutes = 800; })).toBe('dialogue.casual.greet.midday');
    expect(opening()).toBe('dialogue.casual.greet.morning');
    expect(menus.size).toBe(1); // every context offers the same four replies
  });

  it('phrases the reply by personality and mood too', () => {
    const replyLine = (setup: (w: FakeWorld) => void) => {
      const r = rig();
      setup(r.world);
      r.engine.start('npc_a', BASIC_DIALOGUE_ID);
      expect(r.engine.choose('c_hello')).toBe(true);
      return r.engine.view()!.lineKey;
    };
    expect(replyLine((w) => { w.personalityOf.npc_a = 'warm'; })).toBe('dialogue.casual.hello.warm');
    expect(replyLine((w) => { w.personalityOf.npc_a = 'direct'; })).toBe('dialogue.casual.hello.direct');
    expect(replyLine((w) => { w.moodNow = 'anxious'; })).toBe('dialogue.casual.hello.tense');
    expect(replyLine((w) => { w.minutes = 800; })).toBe('dialogue.casual.hello.midday');
    expect(replyLine((w) => { w.roleOf.npc_a = 'vendor'; })).toBe('dialogue.casual.hello.vendor');
  });

  it('recognises a person already spoken to, and re-announces the line when the world changes', () => {
    const clock = rig();
    clock.engine.start('npc_a', BASIC_DIALOGUE_ID);
    expect(clock.engine.view()!.lineKey).toBe('dialogue.casual.greet.morning');
    const before = clock.changed.length;
    clock.world.minutes = 800; // the clock moved on while the card is open
    clock.engine.update();
    expect(clock.changed.length).toBe(before + 1);
    expect(clock.engine.view()!.lineKey).toBe('dialogue.casual.greet.midday');

    const r = rig();
    for (let i = 0; i < 2; i++) {
      r.engine.start('npc_a', BASIC_DIALOGUE_ID);
      r.engine.choose('c_hello');
      r.engine.choose('c_bye');
      r.engine.choose('c_leave');
    }
    r.engine.start('npc_a', BASIC_DIALOGUE_ID);
    expect(r.engine.view()!.lineKey).toBe('dialogue.casual.greet.again');
    r.engine.choose('c_hello');
    expect(r.engine.view()!.lineKey).toBe('dialogue.casual.hello.again'); // familiarity outranks the time line
  });

  it('repeated greetings cap familiarity and never touch trust, evidence or objectives', () => {
    const r = rig();
    for (let i = 0; i < 14; i++) {
      r.engine.start('npc_a', BASIC_DIALOGUE_ID);
      r.engine.choose('c_hello');
      r.engine.choose('c_bye');
      r.engine.choose('c_leave');
    }
    expect(r.engine.familiarityOf('npc_a')).toBe(MAX_FAMILIARITY);
    expect(r.engine.trustOf('npc_a')).toBe(0);
    expect(r.domain).toEqual([]);
    expect(r.objectives).toEqual([]);
    r.engine.start('npc_a', BASIC_DIALOGUE_ID);
    expect(r.engine.view()!.lineKey).toBe('dialogue.casual.greet.familiar');
  });

  it('an ordinary person, a key witness and a hidden antagonist are indistinguishable in casual talk', () => {
    const talk = (npcId: string, knowledge?: string) => {
      const r = rig();
      if (knowledge) r.world.knowledge.add(`${npcId}|${knowledge}`);
      r.engine.start(npcId, BASIC_DIALOGUE_ID);
      const first = { line: r.engine.view()!.lineKey, menu: menuOf(r.engine) };
      r.engine.choose('c_hello');
      r.engine.choose('c_bye');
      r.engine.choose('c_leave');
      return { ...first, domain: r.domain, objectives: r.objectives };
    };
    const ordinary = talk('npc_ordinary');
    const witness = talk('npc_witness', 'know_dev_fixture_witness_concern');
    const antagonist = talk('npc_antagonist');
    expect(witness.line).toBe(ordinary.line);
    expect(antagonist.line).toBe(ordinary.line);
    expect(witness.menu).toBe(ordinary.menu);
    expect(antagonist.menu).toBe(ordinary.menu);
    // No evidence, no objective, no cover signal for any of them: casual talk is always harmless.
    expect([...ordinary.domain, ...witness.domain, ...antagonist.domain]).toEqual([]);
    expect([...ordinary.objectives, ...witness.objectives, ...antagonist.objectives]).toEqual([]);
  });

  it('snapshot and restore carry capped social memory as well as taken topics', () => {
    const a = rig();
    a.engine.start('npc_a', BASIC_DIALOGUE_ID);
    a.engine.choose('c_line');
    a.engine.markHelped('npc_a');
    a.engine.cancel('user');
    const snap = JSON.parse(JSON.stringify(a.engine.snapshot()));
    const b = rig();
    b.engine.restore(snap);
    expect(b.engine.familiarityOf('npc_a')).toBe(1);
    expect(b.engine.social.wasHelped('npc_a')).toBe(true);
    expect(b.engine.hasTaken('npc_a', 'c_line')).toBe(true);
    b.engine.start('npc_a', BASIC_DIALOGUE_ID, { resume: false });
    expect(b.engine.view()!.lineKey).toBe('dialogue.casual.greet.again');
  });
});
