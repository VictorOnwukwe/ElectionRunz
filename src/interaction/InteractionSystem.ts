import { TypedEmitter } from '../core/TypedEmitter';

export interface InteractionPoint {
  readonly id: string;
  readonly x: number;
  readonly z: number;
  /** Metres within which the point can be used. */
  readonly radius: number;
  /** Localization key for the prompt label. */
  readonly labelKey: string;
  /**
   * Evaluated every frame. A point that is not enabled is invisible to the
   * player and cannot be used, so gameplay rules (e.g. "not until the tutorial
   * reaches this step") live with the caller, not in this class.
   */
  readonly enabled?: () => boolean;
  /**
   * Runs when the player uses this point. New interaction kinds (e.g. in later acts) bring their own
   * handler here instead of adding a branch to a central switch. The `interacted` event fires as well.
   */
  readonly onInteract?: () => void;
}

export interface InteractionEvents {
  /** The point the player could use right now changed (null = nothing in range). */
  focusChanged: { readonly point: InteractionPoint | null };
  /** The player pressed interact while a point was in range. */
  interacted: { readonly point: InteractionPoint };
}

/**
 * Finds the nearest usable interaction point and fires when the player uses it.
 * Knows nothing about rendering, input devices or the UI.
 */
export class InteractionSystem {
  readonly events = new TypedEmitter<InteractionEvents>();

  private readonly points = new Map<string, InteractionPoint>();
  private current: InteractionPoint | null = null;

  /** Registers a point and returns a function that removes it. Re-registering an id replaces it. */
  register(point: InteractionPoint): () => void {
    this.points.set(point.id, point);
    return () => {
      if (this.points.get(point.id) === point) this.unregister(point.id);
    };
  }

  unregister(id: string): void {
    this.points.delete(id);
    if (this.current?.id === id) this.setFocus(null);
  }

  /** The point currently in range and enabled, if any. */
  get focused(): InteractionPoint | null {
    return this.current;
  }

  /**
   * Call once per frame. `interactPressed` must be an edge (a press this frame),
   * not a held state, so holding the key cannot fire repeatedly.
   */
  update(x: number, z: number, interactPressed: boolean): void {
    let best: InteractionPoint | null = null;
    let bestDistSq = Infinity;
    for (const p of this.points.values()) {
      if (p.enabled && !p.enabled()) continue;
      const dx = x - p.x;
      const dz = z - p.z;
      const d = dx * dx + dz * dz;
      if (d <= p.radius * p.radius && d < bestDistSq) {
        best = p;
        bestDistSq = d;
      }
    }

    this.setFocus(best);
    if (interactPressed && best) {
      best.onInteract?.();
      this.events.emit('interacted', { point: best });
    }
  }

  /** Clears focus (e.g. on Act 1 reset). Registered points stay. */
  reset(): void {
    this.setFocus(null);
  }

  dispose(): void {
    this.points.clear();
    this.current = null;
    this.events.clear();
  }

  private setFocus(point: InteractionPoint | null): void {
    if (point === this.current) return;
    this.current = point;
    this.events.emit('focusChanged', { point });
  }
}
