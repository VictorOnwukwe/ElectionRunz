import type { Point2, Pose } from './Civilian';

/** Closest two people who are standing and watching may be to each other, in metres (a conversation circle claims more: pass `clearance`). */
export const OBSERVATION_SPACING = 0.9;

/**
 * Picks where a voter who is staying to watch should stand.
 *
 * There are only a few watching spots, and people who stay never leave, so a fixed "index modulo spots" choice
 * soon puts two people in exactly the same place. This takes the preferred spot if it is free, then any free spot,
 * and when every spot is busy, a clear place on a ring around the least-crowded one.
 */
export function chooseObservationSpot(
  poses: readonly Pose[],
  preferredIndex: number,
  occupied: readonly (Point2 & { readonly clearance?: number })[],
  isWalkable: (x: number, z: number) => boolean = () => true,
): Pose {
  const n = poses.length;
  if (n === 0) return { x: 0, z: 0, yaw: 0 };
  const free = (x: number, z: number): boolean =>
    isWalkable(x, z) && !occupied.some((o) => Math.hypot(o.x - x, o.z - z) < (o.clearance ?? OBSERVATION_SPACING));

  const start = ((preferredIndex % n) + n) % n;
  for (let k = 0; k < n; k++) {
    const pose = poses[(start + k) % n]!;
    if (free(pose.x, pose.z)) return pose;
  }

  // Every spot has someone on it: ring around the least crowded spot (ties go to the preferred one).
  let base = poses[start]!;
  let bestCrowd = Infinity;
  for (let k = 0; k < n; k++) {
    const pose = poses[(start + k) % n]!;
    const crowd = occupied.filter((o) => Math.hypot(o.x - pose.x, o.z - pose.z) < 2.6).length;
    if (crowd < bestCrowd) {
      bestCrowd = crowd;
      base = pose;
    }
  }
  for (const radius of [1.0, 1.8, 2.6, 3.4]) {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2 + radius;
      const x = base.x + Math.cos(angle) * radius;
      const z = base.z + Math.sin(angle) * radius;
      if (free(x, z)) return { x, z, yaw: base.yaw };
    }
  }
  return base;
}
