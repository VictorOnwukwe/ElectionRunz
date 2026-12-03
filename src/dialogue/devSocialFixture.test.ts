import { describe, expect, it } from 'vitest';
import type { NpcRecord } from '../npc/NpcRoster';
import { DEV_WITNESS_KNOWLEDGE_ID, DevSocialFixture } from './devSocialFixture';

const record = (n: number, availability: NpcRecord['availability'] = 'available', roleId = 'voter'): NpcRecord => ({
  profile: { id: `npc:seed:${n}`, roleId, personalityId: 'warm', scheduleId: roleId },
  bodyId: `civ_${n}`,
  routine: { windows: [{ from: 0, until: 1000 }], protected: true },
  availability,
});

describe('DevSocialFixture', () => {
  it('assigns an ordinary person, a key witness and a hidden antagonist deterministically', () => {
    const records = [record(1), record(2), record(3), record(4)];
    const a = new DevSocialFixture();
    const b = new DevSocialFixture();
    const assigned = a.ensure(records);
    expect(assigned.map((x) => x.role)).toEqual(['ordinary', 'key_witness', 'hidden_antagonist']);
    expect(b.ensure(records)).toEqual(assigned);
    expect(a.ensure(records)).toBe(assigned); // assigning twice never reshuffles mid-run
  });

  it('prefers people who can talk right now, and never labels an official', () => {
    const fixture = new DevSocialFixture();
    const assigned = fixture.ensure([record(1, 'busy'), record(2, 'available'), record(3, 'available'), record(4, 'available', 'official')]);
    expect(assigned.length).toBe(3);
    expect(assigned.map((a) => a.bodyId)).toEqual(['civ_2', 'civ_3', 'civ_1']);
    expect(assigned.every((a) => a.roleId !== 'official')).toBe(true);
  });

  it('gives only the witness fixture knowledge and cycles through the roles', () => {
    const fixture = new DevSocialFixture();
    const assigned = fixture.ensure([record(1), record(2), record(3)]);
    const witness = assigned.find((a) => a.role === 'key_witness')!;
    const ordinary = assigned.find((a) => a.role === 'ordinary')!;
    expect(fixture.knows(witness.npcId, DEV_WITNESS_KNOWLEDGE_ID)).toBe(true);
    expect(fixture.knows(ordinary.npcId, DEV_WITNESS_KNOWLEDGE_ID)).toBe(false);
    expect(assigned.find((a) => a.role === 'hidden_antagonist')!.allegiance).toBe('fictional_antagonist');

    const order = [fixture.next()!.role, fixture.next()!.role, fixture.next()!.role, fixture.next()!.role];
    expect(order).toEqual(['ordinary', 'key_witness', 'hidden_antagonist', 'ordinary']);
  });

  it('resets without leaking assignments into the next run', () => {
    const fixture = new DevSocialFixture();
    fixture.ensure([record(1), record(2), record(3)]);
    expect(fixture.summary()).not.toBe('unassigned');
    fixture.reset();
    expect(fixture.summary()).toBe('unassigned');
    expect(fixture.next()).toBeNull();
    expect(fixture.roleOf('npc:seed:1')).toBeNull();
  });
});
