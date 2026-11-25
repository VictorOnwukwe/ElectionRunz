import { describe, expect, it } from 'vitest';
import { CollisionWorld } from './collision';
import { PU01_MARKERS } from './markers';
import { PollingUnitBlockout } from './PollingUnitBlockout';

describe('CollisionWorld and environment navigability', () => {
  it('detects point and circle intersection against box colliders', () => {
    const world = new CollisionWorld([
      {
        id: 'test_wall',
        minX: -5,
        maxX: 5,
        minZ: -1,
        maxZ: 1,
      },
    ]);

    // Clearly inside
    expect(world.isBlocked(0, 0, 0.35)).toBe(true);

    // Outside and far away
    expect(world.isBlocked(0, 10, 0.35)).toBe(false);

    // Slightly grazing distance (wall edge at z = 1, test at z = 1.2 with radius 0.35 -> distance 0.2 < 0.35 -> blocked)
    expect(world.isBlocked(0, 1.2, 0.35)).toBe(true);

    // Safely outside grazing distance (z = 1.5 with radius 0.35 -> distance 0.5 > 0.35 -> not blocked)
    expect(world.isBlocked(0, 1.5, 0.35)).toBe(false);
  });

  it('resolves collision by sliding circle away from obstacle surface', () => {
    const world = new CollisionWorld([
      {
        id: 'test_wall',
        minX: -5,
        maxX: 5,
        minZ: -1,
        maxZ: 1,
      },
    ]);

    // Position penetrating the north surface (z = 0.9, radius = 0.35)
    const resolved = world.resolve({ x: 0, z: 1.1 }, 0.35);

    // Should push circle out to z >= 1.35
    expect(resolved.z).toBeGreaterThanOrEqual(1.35 - 0.001);
    expect(world.isBlocked(resolved.x, resolved.z, 0.35)).toBe(false);
  });

  it('guarantees that every single gameplay marker is in walkable space and not blocked by colliders', () => {
    const blockout = new PollingUnitBlockout();
    const world = new CollisionWorld(blockout.colliders);

    // Test each marker position with typical player radius (0.3m)
    for (const marker of PU01_MARKERS) {
      const isBlocked = world.isBlocked(marker.position.x, marker.position.z, 0.25);
      expect(
        isBlocked,
        `Marker "${marker.id}" (${marker.label}) at (${marker.position.x}, ${marker.position.z}) is blocked by a collider!`,
      ).toBe(false);
    }

    blockout.dispose();
  });

  it('provides open walkable passage through the main school entrance gate', () => {
    const blockout = new PollingUnitBlockout();
    const world = new CollisionWorld(blockout.colliders);

    // Walking path from roadside (Z: 20) straight through gate (X: 0, Z: 15) into compound (Z: 10)
    for (let z = 20; z >= 8; z -= 0.5) {
      const isBlocked = world.isBlocked(0, z, 0.3);
      expect(isBlocked, `Approach path blocked at z = ${z}`).toBe(false);
    }

    blockout.dispose();
  });
});
