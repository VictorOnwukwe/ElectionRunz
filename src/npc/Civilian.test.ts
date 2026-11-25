import { describe, expect, it } from 'vitest';
import { Civilian } from './Civilian';

const home = { x: 0, z: 0, yaw: Math.PI };

describe('Civilian', () => {
  it('stays put until told to move', () => {
    const c = new Civilian('c1', home);
    c.update(1, 2);
    expect(c.x).toBe(0);
    expect(c.isMoving).toBe(false);
  });

  it('walks to a slot at a fixed speed, then snaps exactly onto it and takes its facing', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 0, z: -1.2, yaw: Math.PI });
    expect(c.isMoving).toBe(true);
    expect(c.isSettling).toBe(true);
    c.update(0.5, 1.6);
    expect(c.z).toBeCloseTo(-0.8, 6);
    c.update(0.5, 1.6);
    expect(c.z).toBe(-1.2);
    expect(c.isMoving).toBe(false);
    expect(c.yaw).toBe(Math.PI);
  });

  it('never overshoots with a huge step', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 1, z: 1, yaw: 0 });
    c.update(100, 5);
    expect(c.x).toBe(1);
    expect(c.z).toBe(1);
  });

  it('retargeting mid-walk heads for the new slot', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 0, z: -2, yaw: Math.PI });
    c.update(0.5, 1);
    c.moveToSlot({ x: 0, z: -1, yaw: Math.PI });
    c.update(10, 1);
    expect(c.z).toBe(-1);
  });

  it('follows a route in order and then departs, even with one big step', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 0, z: -1 }, { x: 3, z: -1 }]);
    expect(c.state).toBe('leaving');
    expect(c.isSettling).toBe(false);
    c.update(0.5, 1);
    expect(c.z).toBeCloseTo(-0.5, 6);
    c.update(100, 1);
    expect(c.state).toBe('departed');
    expect(c.x).toBe(3);
    expect(c.z).toBe(-1);
    expect(c.isMoving).toBe(false);
  });

  it('a leaving civilian ignores slot orders', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 5, z: 0 }]);
    c.moveToSlot({ x: 0, z: -9, yaw: 0 });
    c.update(100, 1);
    expect(c.x).toBe(5);
    expect(c.z).toBe(0);
  });

  it('an empty route departs immediately', () => {
    const c = new Civilian('c1', home);
    c.leave([]);
    expect(c.state).toBe('departed');
  });

  it('reset restores position, facing and state, even mid-walk or departed', () => {
    const c = new Civilian('c1', home);
    c.leave([{ x: 9, z: 9 }]);
    c.update(0.3, 1);
    c.reset();
    expect([c.x, c.z, c.yaw, c.state, c.isMoving]).toEqual([0, 0, Math.PI, 'queued', false]);
    c.leave([{ x: 1, z: 0 }]);
    c.update(10, 1);
    c.reset();
    expect(c.state).toBe('queued');
    expect(c.x).toBe(0);
  });

  it('ignores zero, negative and NaN time', () => {
    const c = new Civilian('c1', home);
    c.moveToSlot({ x: 1, z: 0, yaw: 0 });
    c.update(0, 1);
    c.update(-1, 1);
    c.update(Number.NaN, 1);
    expect(c.x).toBe(0);
  });
});
