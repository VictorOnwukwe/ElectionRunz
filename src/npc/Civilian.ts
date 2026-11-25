export interface Point2 {
  readonly x: number;
  readonly z: number;
}

export interface Pose extends Point2 {
  /** Facing, radians about Y. 0 faces +Z, PI faces -Z (the direction the line moves). */
  readonly yaw: number;
}

/** queued: has a slot (standing or shuffling into it). leaving: walking off. departed: gone until reset. */
export type CivilianState = 'queued' | 'leaving' | 'departed';

/**
 * Simulation state of one queueing civilian: where they are and where they are
 * going. No Three.js; a view reads x/z/yaw. Movement is plain marker-to-marker
 * walking at a fixed speed (no navmesh, no steering), so a run is fully
 * reproducible from the sequence of `dt` values.
 */
export class Civilian {
  x: number;
  z: number;
  yaw: number;
  state: CivilianState = 'queued';

  private moving = false;
  private target: Pose;
  private route: readonly Point2[] = [];
  private routeIndex = 0;

  constructor(
    readonly id: string,
    private readonly home: Pose,
  ) {
    this.x = home.x;
    this.z = home.z;
    this.yaw = home.yaw;
    this.target = home;
  }

  /** True while walking to a slot or off along a route. */
  get isMoving(): boolean {
    return this.moving;
  }

  /** True while shuffling toward a queue slot (a leaving civilian does not count). */
  get isSettling(): boolean {
    return this.state === 'queued' && this.moving;
  }

  /** Walk to a slot. Ignored once the civilian has been released. */
  moveToSlot(slot: Pose): void {
    if (this.state !== 'queued') return;
    this.target = slot;
    this.moving = this.x !== slot.x || this.z !== slot.z;
    if (!this.moving) this.yaw = slot.yaw;
  }

  /** Released from the front: walk the route, then depart. */
  leave(route: readonly Point2[]): void {
    this.state = 'leaving';
    this.route = route;
    this.routeIndex = 0;
    this.moving = route.length > 0;
    if (route.length === 0) this.state = 'departed';
  }

  update(dt: number, speed: number): void {
    if (!this.moving || !(dt > 0)) return;
    let budget = speed * dt;

    if (this.state === 'queued') {
      if (this.stepToward(this.target, budget) !== null) return;
      this.moving = false;
      this.yaw = this.target.yaw;
      return;
    }

    // leaving: spend the step budget along the route, so a long step cannot skip a waypoint.
    while (this.state === 'leaving' && budget > 0) {
      const point = this.route[this.routeIndex];
      if (!point) break;
      const left = this.stepToward(point, budget);
      if (left !== null) return;
      budget -= this.lastStepUsed;
      this.routeIndex += 1;
      if (this.routeIndex >= this.route.length) {
        this.state = 'departed';
        this.moving = false;
      }
    }
  }

  /** Back to the starting slot, standing still, as if the line had just formed. */
  reset(): void {
    this.state = 'queued';
    this.moving = false;
    this.route = [];
    this.routeIndex = 0;
    this.target = this.home;
    this.x = this.home.x;
    this.z = this.home.z;
    this.yaw = this.home.yaw;
  }

  private lastStepUsed = 0;

  /**
   * Moves up to `max` metres toward `to`. Returns null if it arrived (and
   * snapped exactly onto it), otherwise the metres still to go.
   */
  private stepToward(to: Point2, max: number): number | null {
    const dx = to.x - this.x;
    const dz = to.z - this.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= max) {
      this.x = to.x;
      this.z = to.z;
      this.lastStepUsed = dist;
      return null;
    }
    this.x += (dx / dist) * max;
    this.z += (dz / dist) * max;
    this.yaw = Math.atan2(dx, dz);
    this.lastStepUsed = max;
    return dist - max;
  }
}
