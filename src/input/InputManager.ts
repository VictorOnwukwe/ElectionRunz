import { INPUT_ACTIONS, type InputAction } from './actions';

/**
 * A device that produces semantic actions. Keyboard now; a touch/virtual-stick
 * source can implement the same interface later and feed the same actions.
 */
export interface InputSource {
  attach(sink: InputSink): void;
  detach(): void;
}

/** What sources write into. Sources never see gameplay code. */
export interface InputSink {
  setActionDown(action: InputAction, sourceId: string, down: boolean): void;
  /** Called when a source loses focus (blur) and should drop all held actions. */
  releaseAllFrom(sourceId: string): void;
}

/**
 * Aggregates sources into per-frame action state.
 *
 * - `isDown`      held this frame
 * - `wasPressed`  became held this frame
 * - `wasReleased` stopped being held this frame
 *
 * Call `endFrame()` once per frame after gameplay update.
 * An action counts as held while any source holds it, so keyboard and touch
 * can be active at the same time without fighting.
 */
export class InputManager implements InputSink {
  private readonly holders = new Map<InputAction, Set<string>>();
  private readonly pressed = new Set<InputAction>();
  private readonly released = new Set<InputAction>();
  private readonly sources: InputSource[] = [];
  private enabled = true;

  constructor() {
    for (const action of INPUT_ACTIONS) this.holders.set(action, new Set());
  }

  addSource(source: InputSource): void {
    if (this.sources.includes(source)) return;
    this.sources.push(source);
    source.attach(this);
  }

  isDown(action: InputAction): boolean {
    return this.enabled && this.holders.get(action)!.size > 0;
  }

  wasPressed(action: InputAction): boolean {
    return this.enabled && this.pressed.has(action);
  }

  wasReleased(action: InputAction): boolean {
    return this.enabled && this.released.has(action);
  }

  /** Disable to block gameplay input, e.g. while a modal UI is open. */
  setEnabled(enabled: boolean): void {
    if (!enabled) this.releaseAll();
    this.enabled = enabled;
  }

  setActionDown(action: InputAction, sourceId: string, down: boolean): void {
    const set = this.holders.get(action);
    if (!set) return;
    const wasDown = set.size > 0;
    if (down) set.add(sourceId);
    else set.delete(sourceId);
    const isDown = set.size > 0;
    if (!wasDown && isDown) this.pressed.add(action);
    if (wasDown && !isDown) this.released.add(action);
  }

  releaseAllFrom(sourceId: string): void {
    for (const action of INPUT_ACTIONS) this.setActionDown(action, sourceId, false);
  }

  /** Drops every held action (tab blur, modal open, reset). */
  releaseAll(): void {
    for (const [action, set] of this.holders) {
      if (set.size > 0) this.released.add(action);
      set.clear();
    }
  }

  /** Clears edge-triggered state. Call once per frame after all updates. */
  endFrame(): void {
    this.pressed.clear();
    this.released.clear();
  }

  dispose(): void {
    for (const source of this.sources) source.detach();
    this.sources.length = 0;
    this.releaseAll();
    this.endFrame();
  }
}
