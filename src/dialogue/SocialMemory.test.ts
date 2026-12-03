import { describe, expect, it } from 'vitest';
import { MAX_CONVERSATIONS, MAX_FAMILIARITY, MAX_REMEMBERED_NPCS, MAX_TOPICS_PER_NPC, SocialMemory } from './SocialMemory';

describe('SocialMemory', () => {
  it('counts new conversations, caps familiarity and never exceeds its bounds', () => {
    const m = new SocialMemory();
    expect(m.familiarity('npc_a')).toBe(0);
    expect(m.lastConversationAt('npc_a')).toBeNull();

    for (let i = 0; i < 20; i++) m.noteConversation('npc_a', 100 + i);
    expect(m.conversationCount('npc_a')).toBe(20);
    expect(m.familiarity('npc_a')).toBe(MAX_FAMILIARITY);
    expect(m.lastConversationAt('npc_a')).toBe(119);
  });

  it('resuming an interrupted conversation updates the time without counting another meeting', () => {
    const m = new SocialMemory();
    m.noteConversation('npc_a', 10);
    m.noteConversation('npc_a', 50, { resumed: true });
    expect(m.conversationCount('npc_a')).toBe(1);
    expect(m.familiarity('npc_a')).toBe(1);
    expect(m.lastConversationAt('npc_a')).toBe(50);
  });

  it('remembers discussed topics once, in bounded number', () => {
    const m = new SocialMemory();
    m.noteTopic('npc_a', 'c_line');
    m.noteTopic('npc_a', 'c_line');
    expect(m.hasDiscussed('npc_a', 'c_line')).toBe(true);
    expect(m.get('npc_a')!.topics).toEqual(['c_line']);
    for (let i = 0; i < MAX_TOPICS_PER_NPC + 20; i++) m.noteTopic('npc_a', `c_${i}`);
    expect(m.get('npc_a')!.topics).toHaveLength(MAX_TOPICS_PER_NPC);
  });

  it('records the helped flag idempotently and forgets everything on reset', () => {
    const m = new SocialMemory();
    expect(m.wasHelped('npc_a')).toBe(false);
    m.markHelped('npc_a');
    m.markHelped('npc_a');
    expect(m.wasHelped('npc_a')).toBe(true);
    m.reset();
    expect(m.wasHelped('npc_a')).toBe(false);
    expect(m.familiarity('npc_a')).toBe(0);
  });

  it('bounds how many people are remembered', () => {
    const m = new SocialMemory();
    for (let i = 0; i < MAX_REMEMBERED_NPCS + 20; i++) m.noteConversation(`npc_${i}`, i);
    expect(Object.keys(m.snapshot().records)).toHaveLength(MAX_REMEMBERED_NPCS);
  });

  it('round-trips through a snapshot and drops malformed values', () => {
    const a = new SocialMemory();
    a.noteConversation('npc_a', 5);
    a.noteConversation('npc_b', 6);
    a.noteTopic('npc_b', 'c_line');
    a.markHelped('npc_b');
    const snap = JSON.parse(JSON.stringify(a.snapshot()));

    const b = new SocialMemory();
    b.restore(snap);
    expect(b.familiarity('npc_a')).toBe(1);
    expect(b.wasHelped('npc_b')).toBe(true);
    expect(b.hasDiscussed('npc_b', 'c_line')).toBe(true);
    expect(b.lastConversationAt('npc_b')).toBe(6);

    const c = new SocialMemory();
    c.restore({ records: { bad: { conversations: -3, familiarity: 99, helped: 'yes' } } } as never);
    expect(c.conversationCount('bad')).toBe(0);
    expect(c.familiarity('bad')).toBe(MAX_FAMILIARITY); // clamped, never trusted
    expect(c.wasHelped('bad')).toBe(false);

    b.restore(undefined);
    expect(b.familiarity('npc_a')).toBe(0);
  });

  it('one person can never hold more than the conversation cap', () => {
    const m = new SocialMemory();
    for (let i = 0; i < MAX_CONVERSATIONS + 5; i++) m.noteConversation('npc_a', i);
    expect(m.conversationCount('npc_a')).toBe(MAX_CONVERSATIONS);
  });
});
