import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { QueueSystem } from '../election/queue/QueueSystem';
import { Civilian } from './Civilian';
import type { PollingPopulationDirector } from './PollingPopulationDirector';
import { appearanceIndex, QueueView } from './QueueView';

/** Minimal stand-ins: QueueView only reads the crowd list, civilian lookup and the player's slot. */
function rig(ids: string[]) {
  const people = new Map(ids.map((id) => [id, new Civilian(id, { x: 0, z: 0, yaw: 0 })]));
  const list: Civilian[] = [...people.values()];
  const queue = {
    civilians: list,
    getCivilian: (id: string) => people.get(id),
    playerSlotPose: () => null,
  } as unknown as QueueSystem;
  const director = { civilians: list } as unknown as PollingPopulationDirector;
  const view = new QueueView(queue, director);
  const shirt = (id: string): number => {
    const fig = view.root.getObjectByName(`Civilian_${id}`)!;
    let color = -1;
    fig.traverse((o) => {
      if (color === -1 && o instanceof THREE.Mesh && Math.abs(o.position.y - 1.2) < 1e-6) {
        color = (o.material as THREE.MeshStandardMaterial).color.getHex();
      }
    });
    return color;
  };
  return { people, list, view, shirt };
}

describe('QueueView appearance', () => {
  it('derives the outfit key from the civilian id, not list position', () => {
    expect(appearanceIndex('civ_01')).toBe(0);
    expect(appearanceIndex('civ_07')).toBe(6);
    expect(appearanceIndex('civ_23')).toBe(22);
    expect(appearanceIndex('someone')).toBe(appearanceIndex('someone'));
  });

  it('a person who leaves and returns at a different list position keeps the same clothes', () => {
    const r = rig(['civ_01', 'civ_02', 'civ_03', 'civ_04', 'civ_05']);
    const before = r.shirt('civ_03');

    // civ_03 steps out: removed from the crowd and the lookup, so its figure is dropped.
    const away = r.people.get('civ_03')!;
    r.people.delete('civ_03');
    r.list.splice(r.list.indexOf(away), 1);
    r.view.update(0.016);
    expect(r.view.root.getObjectByName('Civilian_civ_03')).toBeUndefined();

    // Others arrive meanwhile, then civ_03 comes back at the end of the list (a new position).
    for (const id of ['civ_11', 'civ_12']) {
      const c = new Civilian(id, { x: 0, z: 0, yaw: 0 });
      r.people.set(id, c);
      r.list.push(c);
    }
    r.people.set('civ_03', away);
    r.list.push(away);
    r.view.update(0.016);

    expect(r.list.indexOf(away)).not.toBe(2);
    expect(r.shirt('civ_03')).toBe(before);
    r.view.dispose();
  });
});
