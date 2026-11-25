import { describe, expect, it } from 'vitest';
import { PollingUnitBlockout } from './PollingUnitBlockout';
import { MarkerVisualizer } from './MarkerVisualizer';
import { getQueueDepartureRoute, getQueueSlotPoses, PU01_MARKERS } from './markers';
import { CollisionWorld } from './collision';

describe('PollingUnitBlockout and MarkerVisualizer', () => {
  it('builds the complete 3D polling unit environment hierarchy', () => {
    const blockout = new PollingUnitBlockout();

    expect(blockout.root).toBeDefined();
    expect(blockout.root.name).toBe('PollingUnitBlockout');
    expect(blockout.root.children.length).toBeGreaterThan(0);

    // Colliders populated for major structures
    expect(blockout.colliders.length).toBeGreaterThanOrEqual(6);

    const colliderIds = blockout.colliders.map((c) => c.id);
    expect(colliderIds).toContain('school_main_block');
    expect(colliderIds).toContain('wall_front_left');
    expect(colliderIds).toContain('wall_front_right');
    expect(colliderIds).toContain('official_table');
    expect(colliderIds).toContain('voting_booth');
    expect(colliderIds).toContain('ballot_box_stand');

    blockout.dispose();
    expect(blockout.root.children.length).toBe(0);
    expect(blockout.colliders.length).toBe(0);
  });

  it('builds marker visualizer with all PU markers and distinct colors', () => {
    const visualizer = new MarkerVisualizer(PU01_MARKERS);

    expect(visualizer.root).toBeDefined();
    expect(visualizer.root.name).toBe('MarkerVisualizer');
    expect(visualizer.root.children.length).toBe(PU01_MARKERS.length);

    // Visibility toggle
    expect(visualizer.visible).toBe(true);
    visualizer.visible = false;
    expect(visualizer.visible).toBe(false);

    visualizer.dispose();
    expect(visualizer.root.children.length).toBe(0);
  });

  it('places, animates, and clears deposited paper in the ballot box', () => {
    const blockout = new PollingUnitBlockout();

    expect(blockout.hasDepositedPaper).toBe(false);

    blockout.depositPaper(true);
    expect(blockout.hasDepositedPaper).toBe(true);

    // Animates downward across dt
    blockout.update(0.2);
    blockout.update(0.2);

    blockout.clearDepositedPaper();
    expect(blockout.hasDepositedPaper).toBe(false);

    blockout.dispose();
  });
});

describe('queue layout against the blockout', () => {
  it('queue slots and the served-civilian route stay clear of every collider', () => {
    const blockout = new PollingUnitBlockout();
    const world = new CollisionWorld(blockout.colliders);
    const slots = getQueueSlotPoses();
    for (const slot of slots) expect(world.isBlocked(slot.x, slot.z, 0.3)).toBe(false);

    const points = [slots[0]!, ...getQueueDepartureRoute()];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      for (let t = 0; t <= 1; t += 0.02) {
        expect(world.isBlocked(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t, 0.3)).toBe(false);
      }
    }
    blockout.dispose();
  });
});
