import type { InputAction } from './actions';
import type { InputSink, InputSource } from './InputManager';

/** KeyboardEvent.code → action. `code` is layout-independent (WASD stays WASD on AZERTY positions). */
export type KeyBindings = Readonly<Record<string, InputAction>>;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  KeyW: 'moveForward',
  ArrowUp: 'moveForward',
  KeyS: 'moveBackward',
  ArrowDown: 'moveBackward',
  KeyA: 'moveLeft',
  ArrowLeft: 'moveLeft',
  KeyD: 'moveRight',
  ArrowRight: 'moveRight',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
  KeyE: 'interact',
  Enter: 'interact',
};

const SOURCE_ID = 'keyboard';

export class KeyboardInputSource implements InputSource {
  private sink: InputSink | null = null;

  constructor(
    private readonly target: Window = window,
    private readonly bindings: KeyBindings = DEFAULT_KEY_BINDINGS,
  ) {}

  attach(sink: InputSink): void {
    if (this.sink) return;
    this.sink = sink;
    this.target.addEventListener('keydown', this.onKeyDown);
    this.target.addEventListener('keyup', this.onKeyUp);
    this.target.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.sink) return;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.sink.releaseAllFrom(SOURCE_ID);
    this.sink = null;
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (isTypingTarget(e.target)) return;
    if (e.code === 'Enter' && e.target instanceof HTMLElement &&
        e.target.closest('button, summary, a[href]')) return;
    const action = this.bindings[e.code];
    if (!action) return;
    e.preventDefault(); // stop arrow keys / space from scrolling
    if (e.repeat) return;
    this.sink?.setActionDown(action, SOURCE_ID, true);
  };

  private readonly onKeyUp = (e: KeyboardEvent): void => {
    const action = this.bindings[e.code];
    if (!action) return;
    this.sink?.setActionDown(action, SOURCE_ID, false);
  };

  private readonly onBlur = (): void => {
    // Keys released while unfocused never send keyup; drop everything.
    this.sink?.releaseAllFrom(SOURCE_ID);
  };
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA';
}
