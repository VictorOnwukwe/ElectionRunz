import { describe, expect, it } from 'vitest';
import { chooseObservationSpot, OBSERVATION_SPACING } from './observationSpots';

const poses = [
  { x: 0, z: 0, yaw: 0 },
  { x: 10, z: 0, yaw: 0 },
  { x: 20, z: 0, yaw: 0 },
];

describe('chooseObservationSpot', () => {
  it('takes the preferred spot when it is free', () => {
    expect(chooseObservationSpot(poses, 1, [])).toBe(poses[1]);
  });

  it('moves on to the next free spot when the preferred one is taken', () => {
    expect(chooseObservationSpot(poses, 1, [{ x: 10, z: 0 }])).toBe(poses[2]);
    expect(chooseObservationSpot(poses, 2, [{ x: 20.2, z: 0.1 }])).toBe(poses[0]);
  });

  it('never puts two people in the same place, however many stay to watch', () => {
    const standing: { x: number; z: number }[] = [];
    for (let i = 0; i < 15; i++) {
      const spot = chooseObservationSpot(poses, i, standing);
      for (const other of standing) {
        expect(Math.hypot(spot.x - other.x, spot.z - other.z)).toBeGreaterThanOrEqual(OBSERVATION_SPACING);
      }
      standing.push(spot);
    }
  });

  it('keeps clear of a whole conversation, not just its centre', () => {
    const spot = chooseObservationSpot(poses, 0, [{ x: 0, z: 0, clearance: 1.9 }]);
    expect(spot).not.toBe(poses[0]);
    expect(Math.hypot(spot.x, spot.z)).toBeGreaterThanOrEqual(1.9);
  });

  it('never picks somewhere that is not walkable', () => {
    const everyone = poses.map((p) => ({ x: p.x, z: p.z }));
    const spot = chooseObservationSpot(poses, 0, everyone, (_x, z) => z >= 0);
    expect(spot.z).toBeGreaterThanOrEqual(0);
  });

  it('copes with no spots at all', () => {
    expect(chooseObservationSpot([], 0, [])).toEqual({ x: 0, z: 0, yaw: 0 });
  });
});
