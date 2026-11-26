import { entersPersonalSpace } from '../world/collision';
import type { InputAction } from '../input/actions';

/** Anything with a position and a Y rotation: a Three.js Object3D, or a plain object in tests. */
export interface Movable {
  position: { x: number; y: number; z: number };
  rotation: { y: number };
}

export interface PlayerControllerSettings {
  walkSpeed: number;
  sprintSpeed: number;
  radius: number;
  turnSharpness: number;
  bounds: number;
}

export interface PlayerSpawn {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
}

export interface PlayerControllerOptions {
  target: Movable;
  input: { isDown(action: InputAction): boolean };
  collision: { resolve(pos: { x: number; z: number }, radius: number): { x: number; z: number } };
  pedestrians?: () => readonly { x: number; z: number; radius: number; state: string }[];
  settings: PlayerControllerSettings;
  spawn: PlayerSpawn;
}

/**
 * Walks the player character from semantic input, relative to the camera.
 * Keyboard, touch stick and any later device all arrive here as the same
 * moveForward / moveBackward / moveLeft / moveRight / sprint actions.
 */
export class PlayerController {
  private readonly target: Movable;
  private readonly input: PlayerControllerOptions['input'];
  private readonly collision: PlayerControllerOptions['collision'];
  private readonly settings: PlayerControllerSettings;
  private readonly spawn: PlayerSpawn;
  private readonly scratch = { x: 0, z: 0 };
  private readonly pedestrians: PlayerControllerOptions['pedestrians'];
  private travelled = 0;
  private moving = false;

  constructor(options: PlayerControllerOptions) {
    this.target = options.target;
    this.pedestrians = options.pedestrians;
    this.input = options.input;
    this.collision = options.collision;
    this.settings = options.settings;
    this.spawn = options.spawn;
    this.resetToSpawn();
  }

  /**
   * Metres actually walked since the last reset. Measured after collision, so
   * pushing against a wall adds nothing: "meaningful movement" can't be faked.
   */
  get distanceTravelled(): number {
    return this.travelled;
  }

  get isMoving(): boolean {
    return this.moving;
  }

  get x(): number {
    return this.target.position.x;
  }

  get z(): number {
    return this.target.position.z;
  }

  resetToSpawn(): void {
    const { target, spawn } = this;
    target.position.x = spawn.x;
    target.position.y = spawn.y;
    target.position.z = spawn.z;
    target.rotation.y = spawn.yaw;
    this.travelled = 0;
    this.moving = false;
  }

  teleportTo(pos: { x: number; y?: number; z: number; yaw?: number }): void {
    this.target.position.x = pos.x;
    this.target.position.y = pos.y ?? this.spawn.y;
    this.target.position.z = pos.z;
    if (pos.yaw !== undefined) {
      this.target.rotation.y = pos.yaw;
    }
    this.moving = false;
  }

  /** `cameraYaw` is the camera's orbit angle: 0 means the camera is behind a player facing -Z. */
  update(dt: number, cameraYaw: number): void {
    const { input, target, settings } = this;
    const forward = (input.isDown('moveForward') ? 1 : 0) - (input.isDown('moveBackward') ? 1 : 0);
    const right = (input.isDown('moveRight') ? 1 : 0) - (input.isDown('moveLeft') ? 1 : 0);

    if ((forward === 0 && right === 0) || dt <= 0) {
      this.moving = false;
      return;
    }

    // Camera-relative basis on the ground plane.
    const sin = Math.sin(cameraYaw);
    const cos = Math.cos(cameraYaw);
    let dx = -sin * forward + cos * right;
    let dz = -cos * forward - sin * right;
    const len = Math.hypot(dx, dz);
    dx /= len;
    dz /= len;

    const speed = input.isDown('sprint') ? settings.sprintSpeed : settings.walkSpeed;
    const fromX = target.position.x;
    const fromZ = target.position.z;

    this.scratch.x = fromX + dx * speed * dt;
    this.scratch.z = fromZ + dz * speed * dt;
    const resolved = this.collision.resolve(this.scratch, settings.radius);
    const b = settings.bounds;
    const x = Math.max(-b, Math.min(b, resolved.x));
    const z = Math.max(-b, Math.min(b, resolved.z));
    for (const other of this.pedestrians?.() ?? []) {
      if (other.state !== 'departed' && entersPersonalSpace(fromX, fromZ, x, z, other, settings.radius)) {
        this.moving = false;
        return;
      }
    }
    target.position.x = x;
    target.position.z = z;
    const distance = Math.hypot(x - fromX, z - fromZ);
    this.travelled += distance;
    this.moving = distance > 0.0001;

    // Turn smoothly toward the direction of travel, the short way round.
    const want = Math.atan2(dx, dz);
    let diff = want - target.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const k = 1 - Math.exp(-settings.turnSharpness * dt);
    target.rotation.y += diff * k;
  }
}
