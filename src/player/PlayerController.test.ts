import { describe, expect, it } from 'vitest';
import type { InputAction } from '../input/actions';
import { CollisionWorld } from '../world/collision';
import { PlayerController } from './PlayerController';

const settings = { walkSpeed: 3, sprintSpeed: 6, radius: 0.35, turnSharpness: 100, bounds: 29 };
const spawn = { x: 0, y: 0, z: 21, yaw: Math.PI };

function make(world = new CollisionWorld(), people: { x: number; z: number; radius: number; state: string }[] = []) {
  const held = new Set<InputAction>();
  const target = { position: { x: 0, y: 0, z: 0 }, rotation: { y: 0 } };
  const controller = new PlayerController({
    target,
    input: { isDown: (a) => held.has(a) },
    collision: world,
    pedestrians: () => people,
    settings,
    spawn,
  });
  return { held, target, controller };
}

describe('PlayerController', () => {
  it('starts at the spawn point facing it', () => {
    const { target } = make();
    expect(target.position).toEqual({ x: 0, y: 0, z: 21 });
    expect(target.rotation.y).toBe(Math.PI);
  });

  it('does nothing and counts no distance without input', () => {
    const { controller, target } = make();
    controller.update(1, 0);
    expect(target.position.z).toBe(21);
    expect(controller.distanceTravelled).toBe(0);
    expect(controller.isMoving).toBe(false);
  });

  it('moveForward walks away from a camera at yaw 0 (toward -Z)', () => {
    const { controller, target, held } = make();
    held.add('moveForward');
    controller.update(1, 0);
    expect(target.position.z).toBeCloseTo(18);
    expect(target.position.x).toBeCloseTo(0);
    expect(controller.distanceTravelled).toBeCloseTo(3);
  });

  it('movement is relative to the camera yaw', () => {
    const { controller, target, held } = make();
    held.add('moveForward');
    controller.update(1, Math.PI / 2); // camera on +X looking toward -X
    expect(target.position.x).toBeCloseTo(-3);
    expect(target.position.z).toBeCloseTo(21);
  });

  it('left/right strafe relative to the camera', () => {
    const { controller, target, held } = make();
    held.add('moveRight');
    controller.update(1, 0);
    expect(target.position.x).toBeCloseTo(3);
    held.clear();
    held.add('moveLeft');
    controller.update(1, 0);
    expect(target.position.x).toBeCloseTo(0);
  });

  it('opposite keys cancel; diagonals are not faster than straight', () => {
    const a = make();
    a.held.add('moveForward');
    a.held.add('moveBackward');
    a.controller.update(1, 0);
    expect(a.controller.distanceTravelled).toBe(0);

    const b = make();
    b.held.add('moveForward');
    b.held.add('moveRight');
    b.controller.update(1, 0);
    expect(b.controller.distanceTravelled).toBeCloseTo(3);
  });

  it('sprint is faster', () => {
    const { controller, held } = make();
    held.add('moveForward');
    held.add('sprint');
    controller.update(1, 0);
    expect(controller.distanceTravelled).toBeCloseTo(6);
  });

  it('turns to face the direction of travel', () => {
    const { controller, target, held } = make();
    held.add('moveRight');
    controller.update(0.5, 0);
    expect(target.rotation.y).toBeCloseTo(Math.PI / 2, 1); // +X
  });

  it('a wall stops the player, and walking into it counts as no distance', () => {
    const world = new CollisionWorld([{ id: 'wall', minX: -5, maxX: 5, minZ: 17, maxZ: 18 }]);
    const { controller, target, held } = make(world);
    held.add('moveForward');
    for (let i = 0; i < 60; i++) controller.update(0.1, 0);
    expect(target.position.z).toBeGreaterThanOrEqual(18 + settings.radius - 0.001);
    const settled = controller.distanceTravelled;
    for (let i = 0; i < 60; i++) controller.update(0.1, 0);
    expect(controller.distanceTravelled).toBeCloseTo(settled, 3);
  });

  it('cannot sprint through a voter, can back away, and resumes when the path clears', () => {
    const voter = { x: 0, z: 20, radius: 0.35, state: 'queued' };
    const { controller, held } = make(new CollisionWorld(), [voter]);
    held.add('moveForward');
    held.add('sprint');
    controller.update(1, 0);
    expect(controller.z).toBe(21);
    expect(controller.distanceTravelled).toBe(0);
    held.delete('moveForward');
    held.add('moveBackward');
    controller.update(0.1, 0);
    expect(controller.z).toBeGreaterThan(21);
    voter.state = 'departed';
    held.delete('moveBackward');
    held.add('moveForward');
    controller.update(1, 0);
    expect(controller.z).toBeLessThan(20);
  });

  it('cannot leave the ground plane', () => {
    const { controller, target, held } = make();
    held.add('moveRight');
    for (let i = 0; i < 200; i++) controller.update(0.1, 0);
    expect(target.position.x).toBe(29);
  });

  it('resetToSpawn restores position, facing and distance', () => {
    const { controller, target, held } = make();
    held.add('moveForward');
    controller.update(1, 0);
    controller.resetToSpawn();
    expect(target.position.z).toBe(21);
    expect(target.rotation.y).toBe(Math.PI);
    expect(controller.distanceTravelled).toBe(0);
  });
});
