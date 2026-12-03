import { describe, expect, it, vi } from 'vitest';
import { InteractionSystem, type InteractionPoint } from './InteractionSystem';

const point = (id: string, x: number, z: number, extra: Partial<InteractionPoint> = {}): InteractionPoint => ({
  id,
  x,
  z,
  radius: 2,
  labelKey: `label.${id}`,
  ...extra,
});

describe('InteractionSystem', () => {
  it('focuses a point only while the player is in range, and reports changes once', () => {
    const sys = new InteractionSystem();
    const onFocus = vi.fn();
    sys.events.on('focusChanged', onFocus);
    sys.register(point('a', 0, 0));

    sys.update(10, 10, false);
    expect(sys.focused).toBeNull();
    expect(onFocus).not.toHaveBeenCalled();

    sys.update(1, 0, false);
    sys.update(1.5, 0, false); // still the same point
    expect(sys.focused?.id).toBe('a');
    expect(onFocus).toHaveBeenCalledTimes(1);

    sys.update(10, 10, false);
    expect(sys.focused).toBeNull();
    expect(onFocus).toHaveBeenCalledTimes(2);
  });

  it('fires interacted only on a press while in range', () => {
    const sys = new InteractionSystem();
    const onUse = vi.fn();
    sys.events.on('interacted', onUse);
    sys.register(point('a', 0, 0));

    sys.update(10, 10, true); // pressed, nothing in range
    expect(onUse).not.toHaveBeenCalled();
    sys.update(0, 0, false); // in range, not pressed
    expect(onUse).not.toHaveBeenCalled();
    sys.update(0, 0, true);
    expect(onUse).toHaveBeenCalledTimes(1);
    expect(onUse.mock.calls[0][0].point.id).toBe('a');
  });

  it('picks the nearest of several points', () => {
    const sys = new InteractionSystem();
    sys.register(point('far', 1.5, 0));
    sys.register(point('near', 0.5, 0));
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('near');
  });

  it('a disabled point is invisible and unusable, and re-evaluates every frame', () => {
    const sys = new InteractionSystem();
    const onUse = vi.fn();
    sys.events.on('interacted', onUse);
    let on = false;
    sys.register(point('gated', 0, 0, { enabled: () => on }));

    sys.update(0, 0, true);
    expect(sys.focused).toBeNull();
    expect(onUse).not.toHaveBeenCalled();

    on = true;
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('gated');

    on = false; // e.g. the tutorial moved on: no stale prompt
    sys.update(0, 0, true);
    expect(sys.focused).toBeNull();
    expect(onUse).not.toHaveBeenCalled();
  });

  it('unregister removes the point and clears focus; re-registering an id replaces it', () => {
    const sys = new InteractionSystem();
    const off = sys.register(point('a', 0, 0));
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('a');
    off();
    expect(sys.focused).toBeNull();

    sys.register(point('a', 0, 0, { radius: 1 }));
    sys.register(point('a', 50, 50));
    sys.update(0, 0, false);
    expect(sys.focused).toBeNull();
  });

  it('reset clears focus but keeps points; dispose clears everything', () => {
    const sys = new InteractionSystem();
    sys.register(point('a', 0, 0));
    sys.update(0, 0, false);
    sys.reset();
    expect(sys.focused).toBeNull();
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('a');
    sys.dispose();
    sys.update(0, 0, false);
    expect(sys.focused).toBeNull();
  });
});

describe('InteractionSystem: points that bring their own handler', () => {
  it('runs the point\'s own handler on use, and still fires interacted', () => {
    const system = new InteractionSystem();
    let used = 0;
    const seen: string[] = [];
    system.events.on('interacted', ({ point }) => seen.push(point.id));
    system.register({ id: 'report_issue', x: 0, z: 0, radius: 1, labelKey: 'x', onInteract: () => used++ });
    system.update(0, 0, false);
    expect(used).toBe(0);
    system.update(0, 0, true);
    expect(used).toBe(1);
    expect(seen).toEqual(['report_issue']);
  });
});

describe('InteractionSystem: fallback (yielding) points', () => {
  it('offers a yielding point only when no ordinary point is in range', () => {
    const sys = new InteractionSystem();
    const used: string[] = [];
    sys.register(point('desk', 0.4, 0, { onInteract: () => used.push('desk') }));
    sys.register(point('talk', 0, 0, { yields: true, onInteract: () => used.push('talk') }));

    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('desk'); // nearest ordinary point wins, even though talk is closer

    sys.update(0, 0, true);
    expect(used).toEqual(['desk']);

    sys.unregister('desk');
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('talk');
    sys.update(0, 0, true);
    expect(used).toEqual(['desk', 'talk']);
  });

  it('picks the nearest of several yielding points when nothing ordinary is in range', () => {
    const sys = new InteractionSystem();
    sys.register(point('talk_far', 1.5, 0, { yields: true }));
    sys.register(point('talk_near', 0.5, 0, { yields: true }));
    sys.update(0, 0, false);
    expect(sys.focused?.id).toBe('talk_near');
  });
});
