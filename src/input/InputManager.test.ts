import { describe, expect, it } from 'vitest';
import { InputManager } from './InputManager';

describe('InputManager look channel', () => {
  it('accumulates look until consumed, then clears', () => {
    const input = new InputManager();
    const out = { x: 0, y: 0 };
    input.addLook(0.1, 0.02);
    input.addLook(0.2, -0.01);
    input.consumeLook(out);
    expect(out.x).toBeCloseTo(0.3);
    expect(out.y).toBeCloseTo(0.01);
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });
  });

  it('ignores non-finite look and look while disabled', () => {
    const input = new InputManager();
    const out = { x: 0, y: 0 };
    input.addLook(Number.NaN, 1);
    input.addLook(1, Number.POSITIVE_INFINITY);
    input.setEnabled(false);
    input.addLook(1, 1);
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });
  });

  it('releaseAll drops pending look so nothing leaks across a reset or tab blur', () => {
    const input = new InputManager();
    const out = { x: 0, y: 0 };
    input.addLook(1, 1);
    input.releaseAll();
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });
  });
});

describe('InputManager.tap', () => {
  it('reads as pressed for the frame without leaving the action held', () => {
    const input = new InputManager();
    input.tap('interact');
    expect(input.wasPressed('interact')).toBe(true);
    expect(input.isDown('interact')).toBe(false);
    input.endFrame();
    expect(input.wasPressed('interact')).toBe(false);
  });

  it('does nothing while disabled', () => {
    const input = new InputManager();
    input.setEnabled(false);
    input.tap('interact');
    input.setEnabled(true);
    expect(input.wasPressed('interact')).toBe(false);
  });

  it('keyboard and touch can hold the same action without fighting', () => {
    const input = new InputManager();
    input.setActionDown('moveForward', 'keyboard', true);
    input.setActionDown('moveForward', 'pointer', true);
    input.setActionDown('moveForward', 'keyboard', false);
    expect(input.isDown('moveForward')).toBe(true);
    input.setActionDown('moveForward', 'pointer', false);
    expect(input.isDown('moveForward')).toBe(false);
  });
});

it('reset clears queued actions and resets attached input sources without reattaching them', () => {
  const input = new InputManager();
  let attachments = 0;
  let resets = 0;
  input.addSource({
    attach: () => { attachments++; },
    detach: () => {},
    reset: () => { resets++; },
  });
  input.tap('interact');
  input.setActionDown('moveForward', 'pointer', true);
  input.addLook(0.2, 0.1);
  input.reset();
  expect(input.wasPressed('interact')).toBe(false);
  expect(input.wasReleased('moveForward')).toBe(false);
  expect(input.isDown('moveForward')).toBe(false);
  const look = { x: 1, y: 1 };
  input.consumeLook(look);
  expect(look).toEqual({ x: 0, y: 0 });
  expect({ attachments, resets }).toEqual({ attachments: 1, resets: 1 });
});
