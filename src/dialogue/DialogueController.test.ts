import { describe, expect, it } from 'vitest';
import type { NpcAvailability, ObjectiveStatus } from '../investigation/contracts';
import type { CrowdMoodState } from '../election/mood/crowdMoodTypes';
import { DIALOGUE_GRAPHS } from './dialogueContent';
import { DialogueEngine, type DialogueWorld } from './DialogueEngine';
import { DialogueController, type DialogueBody } from './DialogueController';

class FakeWorld implements DialogueWorld {
  availabilityOf: Record<string, NpcAvailability> = {};
  availability(id: string) { return this.availabilityOf[id] ?? 'available'; }
  personality() { return undefined; }
  role() { return 'voter'; }
  queueState() { return 'steady' as const; }
  mood(): CrowdMoodState { return 'calm'; }
  knows() { return false; }
  evidenceAtLeast() { return false; }
  objectiveStatus(): ObjectiveStatus | undefined { return undefined; }
  clockMinutes() { return 600; }
  atSeconds() { return 100; }
  scenarioRevision() { return 0; }
}

function rig() {
  const world = new FakeWorld();
  const engine = new DialogueEngine({ graphs: DIALOGUE_GRAPHS, world });
  const body: DialogueBody = {
    x: 0,
    z: 0,
    hold() { held += 1; },
    releaseHold() { released += 1; },
  };
  let held = 0;
  let released = 0;
  let canStart = true;
  const talkable: Record<string, boolean> = {};
  const controller = new DialogueController({
    engine,
    bodyOf: (id) => (id === 'npc_a' ? body : null),
    candidates: () => ['npc_a', 'npc_b'],
    canStart: () => canStart,
    availabilityOf: (id) => world.availability(id),
    canTalkTo: (id) => talkable[id] ?? true,
  });
  return { world, engine, body, controller, talkable, setCanStart: (v: boolean) => (canStart = v), held: () => held, released: () => released };
}

describe('DialogueController: neutral talk target', () => {
  it('offers the nearest person in range, with a body, that the game allows', () => {
    const { controller, talkable } = rig();
    expect(controller.talkTarget(0, 0)).toEqual({ npcId: 'npc_a', x: 0, z: 0 });
    expect(controller.talkTarget(3, 0)).toBeNull(); // nobody close enough
    talkable.npc_a = false;
    expect(controller.talkTarget(0, 0)).toBeNull();
  });

  it('never offers a private voter, and skips people who are away or gone', () => {
    const { controller, world } = rig();
    world.availabilityOf.npc_a = 'private';
    expect(controller.talkTarget(0, 0)).toBeNull();
    world.availabilityOf.npc_a = 'away';
    expect(controller.talkTarget(0, 0)).toBeNull();
    world.availabilityOf.npc_a = 'gone';
    expect(controller.talkTarget(0, 0)).toBeNull();
    world.availabilityOf.npc_a = 'busy';
    expect(controller.talkTarget(0, 0)?.npcId).toBe('npc_a'); // busy people are offered, and may defer
  });
});

describe('DialogueController: holds and walking away', () => {
  it('holds the person while the conversation is open, and releases on walk-away', () => {
    const { engine, controller, held, released } = rig();
    const result = controller.talkTo('npc_a');
    expect(result.ok).toBe(true);
    expect(engine.isActive).toBe(true);
    expect(held()).toBeGreaterThan(0);
    controller.update(2, 0); // still close
    expect(engine.isActive).toBe(true);
    controller.update(10, 0); // walked away
    expect(engine.isActive).toBe(false);
    expect(released()).toBeGreaterThan(0);
  });

  it('refuses to start while another card owns the player, and resets cleanly', () => {
    const { engine, controller, setCanStart, released } = rig();
    setCanStart(false);
    expect(controller.talkTo('npc_a')).toEqual({ ok: false, reason: 'not_allowed' });
    expect(engine.isActive).toBe(false);
    setCanStart(true);
    expect(controller.talkTo('npc_a').ok).toBe(true);
    controller.reset();
    expect(engine.isActive).toBe(false);
    expect(released()).toBeGreaterThan(0);
  });
});
