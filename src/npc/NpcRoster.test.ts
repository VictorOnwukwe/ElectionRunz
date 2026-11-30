import { describe, expect, it } from 'vitest';
import { NpcRoster } from './NpcRoster';
import { Civilian } from './Civilian';
import { resolveSources } from '../investigation/investigationRules';
import { EXAMPLE_INVESTIGATION } from '../investigation/fixtures/exampleInvestigation';

describe('NPC identity and availability', () => {
  it('reproduces profiles across 100 seeds independently of ambient randomness', () => {
    for (let seed = 0; seed < 100; seed++) {
      const a = new NpcRoster(String(seed)); const b = new NpcRoster(String(seed));
      for (const role of ['voter', 'vendor', 'local_resident', 'observer', 'official'] as const) {
        a.register(role, role); Math.random(); b.register(role, role);
      }
      expect(a.records()).toEqual(b.records());
      expect(new Set(a.records().map(n => n.profile.id)).size).toBe(5);
    }
  });
  it('keeps bounded deduplicated history separate from mood and personality', () => {
    const roster = new NpcRoster('memory'); const id = roster.register('body')!;
    const profile = roster.get(id)!.profile;
    roster.remember(id, 'greet'); roster.remember(id, 'greet');
    expect(roster.memory(id).familiarity).toBe(1);
    for (let n = 0; n < 100; n++) roster.remember(id, String(n));
    expect(roster.memory(id).eventIds).toHaveLength(64);
    expect(roster.memory(id).familiarity).toBe(8);
    expect(roster.socialContext(id, 'anxious')!.profile).toEqual(profile);
    roster.reset(); expect(roster.memory(id).eventIds).toEqual([]);
    expect(roster.register('body')).toBe(id);
  });
  it('can rebind a render body without transferring or losing social history', () => {
    const roster = new NpcRoster('pool'); const id = roster.register('old-body')!;
    roster.remember(id, 'helped'); roster.rebind(id, 'new-body');
    expect(roster.idForBody('old-body')).toBeUndefined();
    expect(roster.idForBody('new-body')).toBe(id);
    expect(roster.memory(id).eventIds).toEqual(['helped']);
    const other = roster.register('other-body')!;
    expect(() => roster.rebind(other, 'new-body')).toThrow();
  });
  it('defers private/busy bodies and emits distinct deduplicatable transitions', () => {
    const roster = new NpcRoster('availability'); const id = roster.register('body')!;
    const c = new Civilian('body', { x: 0, z: 0, yaw: 0 });
    const events: string[] = [];
    roster.events.on('changed', e => events.push(e.eventId));
    c.state = 'voting_privately'; roster.updateBody(c, 10); roster.updateBody(c, 10);
    expect(roster.availability(id)).toBe('private');
    c.state = 'staying_to_observe'; roster.updateBody(c, 11);
    c.state = 'departed'; roster.updateBody(c, 12);
    expect(roster.availability(id)).toBe('away');
    roster.updateBody(c, 6000); expect(roster.availability(id)).toBe('gone');
    expect(new Set(events).size).toBe(4);
    expect(roster.availability('missing')).toBe('gone');
  });
  it('validates authored windows and exposes unavailable fallback to missions', () => {
    const roster = new NpcRoster('windows'); const id = roster.register('body')!;
    expect(() => roster.setRoutine(id, { protected: true, windows: [{ from: 10, until: 5 }] })).toThrow();
    roster.setRoutine(id, { protected: true, windows: [{ from: 10, until: 20 }] });
    expect(roster.present(id, 10)).toBe(true); expect(roster.present(id, 20)).toBe(false);
    const objective = EXAMPLE_INVESTIGATION.missions[0]!.objectives.find(o => o.requirement.claimId)!;
    const result = resolveSources(objective, EXAMPLE_INVESTIGATION.variants[0]!, EXAMPLE_INVESTIGATION, roster.availability, []);
    expect(result.kind).toBe('unavailable');
    if (result.kind === 'unavailable') expect(result.outcome).toBe(objective.onSourceUnavailable);
  });
});
