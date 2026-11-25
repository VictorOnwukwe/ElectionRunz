import { describe, expect, it, vi } from 'vitest';
import { InputManager } from './InputManager';
import {
  PointerControlsSource,
  type BlurTargetLike,
  type PointerControlsOptions,
  type PointerTargetLike,
  type StickVisual,
} from './PointerControlsSource';

type Listener = (e: PointerEvent) => void;

class FakeTarget implements PointerTargetLike {
  listeners = new Map<string, Set<Listener>>();
  captured = new Set<number>();
  addEventListener(type: string, l: Listener): void {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(l);
  }
  removeEventListener(type: string, l: Listener): void {
    this.listeners.get(type)?.delete(l);
  }
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 1000, height: 600 };
  }
  setPointerCapture(id: number): void {
    this.captured.add(id);
  }
  releasePointerCapture(id: number): void {
    this.captured.delete(id);
  }
  fire(type: string, e: Partial<PointerEvent>): void {
    for (const l of [...(this.listeners.get(type) ?? [])]) l(e as PointerEvent);
  }
  count(): number {
    let n = 0;
    for (const set of this.listeners.values()) n += set.size;
    return n;
  }
}

class FakeBlur implements BlurTargetLike {
  private fns = new Set<() => void>();
  addEventListener(_t: 'blur', l: () => void): void {
    this.fns.add(l);
  }
  removeEventListener(_t: 'blur', l: () => void): void {
    this.fns.delete(l);
  }
  blur(): void {
    this.fns.forEach((f) => f());
  }
  get size(): number {
    return this.fns.size;
  }
}

function setup(overrides: Partial<PointerControlsOptions> = {}) {
  const target = new FakeTarget();
  const blur = new FakeBlur();
  const visual: StickVisual = { show: vi.fn(), move: vi.fn(), hide: vi.fn() };
  const input = new InputManager();
  const source = new PointerControlsSource({
    target,
    blurTarget: blur,
    visual,
    mouseLookSensitivity: 0.01,
    touchLookSensitivity: 0.02,
    stickRadius: 50,
    stickDeadzone: 0.2,
    stickZoneFraction: 0.45,
    ...overrides,
  });
  input.addSource(source);
  return { target, blur, visual, input, source };
}

const touch = (id: number, x: number, y: number): Partial<PointerEvent> => ({
  pointerId: id,
  pointerType: 'touch',
  clientX: x,
  clientY: y,
  button: 0,
});
const mouse = (x: number, y: number, button = 0): Partial<PointerEvent> => ({
  pointerId: 1,
  pointerType: 'mouse',
  clientX: x,
  clientY: y,
  button,
});

describe('mouse', () => {
  it('drag looks; hover and non-primary buttons do not', () => {
    const { target, input } = setup();
    const out = { x: 0, y: 0 };

    target.fire('pointermove', mouse(300, 300)); // hover: not tracked
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });

    target.fire('pointerdown', mouse(100, 100, 2)); // right button
    target.fire('pointermove', mouse(200, 100));
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });

    target.fire('pointerdown', mouse(100, 100));
    target.fire('pointermove', mouse(150, 120));
    input.consumeLook(out);
    expect(out.x).toBeCloseTo(0.5);
    expect(out.y).toBeCloseTo(0.2);

    target.fire('pointerup', mouse(150, 120));
    target.fire('pointermove', mouse(400, 400));
    input.consumeLook(out);
    expect(out).toEqual({ x: 0, y: 0 });
  });
});

describe('touch', () => {
  it('left-zone touch is a stick that drives the same move actions as the keyboard', () => {
    const { target, input, visual } = setup();
    target.fire('pointerdown', touch(7, 100, 400));
    expect(visual.show).toHaveBeenCalledWith(100, 400);

    target.fire('pointermove', touch(7, 100, 360)); // up 40 of 50 -> forward
    expect(input.isDown('moveForward')).toBe(true);
    expect(input.isDown('moveBackward')).toBe(false);
    expect(input.isDown('sprint')).toBe(false);

    target.fire('pointermove', touch(7, 140, 400)); // right
    expect(input.isDown('moveRight')).toBe(true);
    expect(input.isDown('moveForward')).toBe(false);

    target.fire('pointermove', touch(7, 100, 300)); // pushed to the limit
    expect(input.isDown('moveForward')).toBe(true);
    expect(input.isDown('sprint')).toBe(true);

    target.fire('pointerup', touch(7, 100, 300));
    for (const a of ['moveForward', 'moveBackward', 'moveLeft', 'moveRight', 'sprint'] as const) {
      expect(input.isDown(a)).toBe(false);
    }
    expect(visual.hide).toHaveBeenCalled();
  });

  it('respects the deadzone', () => {
    const { target, input } = setup();
    target.fire('pointerdown', touch(1, 100, 400));
    target.fire('pointermove', touch(1, 104, 396)); // 5.6px of 50 -> inside 20% deadzone
    expect(input.isDown('moveForward')).toBe(false);
  });

  it('right-zone touch looks, using touch sensitivity', () => {
    const { target, input } = setup();
    const out = { x: 0, y: 0 };
    target.fire('pointerdown', touch(2, 800, 300));
    target.fire('pointermove', touch(2, 810, 295));
    input.consumeLook(out);
    expect(out.x).toBeCloseTo(0.2);
    expect(out.y).toBeCloseTo(-0.1);
  });

  it('move and look work at the same time with two fingers; extra fingers are ignored', () => {
    const { target, input } = setup();
    const out = { x: 0, y: 0 };
    target.fire('pointerdown', touch(1, 100, 400));
    target.fire('pointerdown', touch(2, 800, 300));
    target.fire('pointerdown', touch(3, 120, 420)); // second stick finger
    target.fire('pointerdown', touch(4, 900, 300)); // second look finger
    target.fire('pointermove', touch(1, 100, 360));
    target.fire('pointermove', touch(2, 820, 300));
    target.fire('pointermove', touch(3, 120, 100)); // ignored
    target.fire('pointermove', touch(4, 900, 100)); // ignored
    input.consumeLook(out);
    expect(input.isDown('moveForward')).toBe(true);
    expect(out.x).toBeCloseTo(0.4);
    expect(out.y).toBeCloseTo(0);
  });

  it('pointercancel and lostpointercapture release held movement', () => {
    for (const type of ['pointercancel', 'lostpointercapture']) {
      const { target, input } = setup();
      target.fire('pointerdown', touch(1, 100, 400));
      target.fire('pointermove', touch(1, 100, 340));
      expect(input.isDown('moveForward')).toBe(true);
      target.fire(type, touch(1, 100, 340));
      expect(input.isDown('moveForward')).toBe(false);
      expect(target.captured.size).toBe(0);
    }
  });

  it('tab blur releases everything', () => {
    const { target, blur, input } = setup();
    target.fire('pointerdown', touch(1, 100, 400));
    target.fire('pointermove', touch(1, 100, 340));
    blur.blur();
    expect(input.isDown('moveForward')).toBe(false);
  });
});

describe('lifecycle', () => {
  it('detach removes every listener and releases held input; re-adding does not duplicate', () => {
    const { target, blur, input, source } = setup();
    expect(target.count()).toBeGreaterThan(0);
    target.fire('pointerdown', touch(1, 100, 400));
    target.fire('pointermove', touch(1, 100, 340));
    source.detach();
    expect(target.count()).toBe(0);
    expect(blur.size).toBe(0);
    expect(input.isDown('moveForward')).toBe(false);

    source.attach(input);
    const once = target.count();
    source.attach(input); // a second attach is a no-op, not a duplicate listener set
    expect(target.count()).toBe(once);
    source.detach();
    source.attach(input);
    expect(target.count()).toBe(once);
  });
});
