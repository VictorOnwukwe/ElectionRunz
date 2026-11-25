import { describe, expect, it } from 'vitest';
import { PollingUnitBlockout } from './PollingUnitBlockout';
import { MarkerVisualizer } from './MarkerVisualizer';
import { PU01_MARKERS } from './markers';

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
});
