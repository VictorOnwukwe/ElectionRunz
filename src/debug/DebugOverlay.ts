import type { FrameInfo } from '../core/GameLoop';
import type { InputManager } from '../input/InputManager';
import { INPUT_ACTIONS } from '../input/actions';

/** Tiny dev-only text overlay: FPS, frame time, held input actions. */
export class DebugOverlay {
  private readonly el: HTMLDivElement;
  private accum = 0;
  private frames = 0;
  private fps = 0;
  private lastText = '';

  constructor(
    parent: HTMLElement,
    private readonly input: InputManager,
    private readonly info: () => string = () => '',
  ) {
    this.el = document.createElement('div');
    this.el.className = 'debug-overlay';
    parent.appendChild(this.el);
  }

  update(frame: FrameInfo): void {
    this.accum += frame.rawDelta;
    this.frames += 1;
    // Refresh the DOM a few times a second, not every frame.
    if (this.accum < 0.25) return;

    this.fps = Math.round(this.frames / this.accum);
    const ms = ((this.accum / this.frames) * 1000).toFixed(1);
    this.accum = 0;
    this.frames = 0;

    const held = INPUT_ACTIONS.filter((a) => this.input.isDown(a)).join(' ') || '-';
    const extra = this.info();
    const text = `FPS ${this.fps}  ${ms}ms\ninput ${held}${extra ? `\n${extra}` : ''}`;
    if (text !== this.lastText) {
      this.el.textContent = text;
      this.lastText = text;
    }
  }

  dispose(): void {
    this.el.remove();
  }
}
