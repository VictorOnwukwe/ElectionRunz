/**
 * Simple 2D/3D collision bounds to prevent walking through major structures
 * while keeping all interaction points and markers easily reachable.
 */

export const PLAYER_RADIUS = 0.35;

export interface BoxCollider {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export class CollisionWorld {
  private readonly colliders: BoxCollider[] = [];

  constructor(initialColliders?: readonly BoxCollider[]) {
    if (initialColliders) {
      this.colliders.push(...initialColliders);
    }
  }

  get all(): readonly BoxCollider[] {
    return this.colliders;
  }

  addCollider(collider: BoxCollider): void {
    this.colliders.push(collider);
  }

  clear(): void {
    this.colliders.length = 0;
  }

  /**
   * Tests whether a circle of given radius at (x, z) intersects any collider.
   */
  isBlocked(x: number, z: number, radius = 0.35): boolean {
    for (const b of this.colliders) {
      // Find closest point on AABB to circle center
      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));

      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < radius * radius) {
        return true;
      }
    }
    return false;
  }

  /**
   * Resolves collision for a circle at (x, z) with given radius.
   * Slides along obstacle surfaces and returns the resolved position.
   */
  resolve(pos: { x: number; z: number }, radius = 0.35): { x: number; z: number } {
    let resX = pos.x;
    let resZ = pos.z;

    for (const b of this.colliders) {
      const closestX = Math.max(b.minX, Math.min(resX, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(resZ, b.maxZ));

      const dx = resX - closestX;
      const dz = resZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 0.0001) {
          const overlap = radius - dist;
          resX += (dx / dist) * overlap;
          resZ += (dz / dist) * overlap;
        } else {
          // Circle center is inside the box: push out along shortest axis
          const left = resX - b.minX;
          const right = b.maxX - resX;
          const top = resZ - b.minZ;
          const bottom = b.maxZ - resZ;
          const minOverlap = Math.min(left, right, top, bottom);

          if (minOverlap === left) resX = b.minX - radius;
          else if (minOverlap === right) resX = b.maxX + radius;
          else if (minOverlap === top) resZ = b.minZ - radius;
          else resZ = b.maxZ + radius;
        }
      }
    }

    return { x: resX, z: resZ };
  }
}

/** Swept personal space. An actor already touching another can always back away. */
export function entersPersonalSpace(
  fromX: number, fromZ: number, toX: number, toZ: number,
  other: { x: number; z: number; radius: number }, radius: number,
): boolean {
  const dx = toX - fromX;
  const dz = toZ - fromZ;
  const lengthSq = dx * dx + dz * dz;
  if (!lengthSq) return false;
  const x = other.x - fromX;
  const z = other.z - fromZ;
  const projection = (x * dx + z * dz) / lengthSq;
  if (projection <= 0) return false;
  const t = Math.min(1, projection);
  return (x - dx * t) ** 2 + (z - dz * t) ** 2 < (radius + other.radius) ** 2 - 1e-10;
}
