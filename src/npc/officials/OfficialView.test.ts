import { describe, expect, it } from 'vitest';
import { OfficialView } from './OfficialView';

describe('OfficialView', () => {
  it('creates official humanoid models at designated stations under the canopy', () => {
    const view = new OfficialView();
    expect(view.root.children.length).toBe(3);

    const acc = view.root.getObjectByName('official_apo_accreditation');
    const ballot = view.root.getObjectByName('official_apo_ballot');
    const po = view.root.getObjectByName('official_presiding_officer');

    expect(acc).toBeDefined();
    expect(ballot).toBeDefined();
    expect(po).toBeDefined();

    expect(acc?.position.x).toBe(3.5);
    expect(ballot?.position.x).toBe(4.5);
    expect(po?.position.x).toBe(2.5);

    view.dispose();
  });

  it('updates idle animations and head orientation toward player', () => {
    const view = new OfficialView();
    expect(() => view.update(0.016, 3.5, -3.0)).not.toThrow();
    view.dispose();
  });

  it('cleans up resources upon disposal', () => {
    const view = new OfficialView();
    view.dispose();
    expect(view.root.children.length).toBe(0);
  });
});
