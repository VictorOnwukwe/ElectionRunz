import type { FrameInfo } from '../core/GameLoop';
import type { InputManager } from '../input/InputManager';
import { INPUT_ACTIONS } from '../input/actions';

/** Remembers whether the overlay is expanded (per browser, dev only). */
const OPEN_KEY = 'election_day_dev_overlay_open';

/**
 * Tiny dev-only text overlay: FPS, frame time, held input actions and game state. Collapsed by default to a small
 * "dev ▸ FPS" button so it does not cover the view; click to expand. The choice is remembered.
 */
export class DebugOverlay {
  private readonly el: HTMLDivElement;
  /** Row of small dev toggles; other dev tools (e.g. NPC tags) may add their buttons here. */
  readonly bar: HTMLDivElement;
  private readonly toggle: HTMLButtonElement;
  private readonly body: HTMLDivElement;
  private open: boolean;
  private accum = 0;
  private frames = 0;
  private fps = 0;
  private lastText = '';

  constructor(
    parent: HTMLElement,
    private readonly input: InputManager,
    private readonly info: () => string = () => '',
  ) {
    this.open = readOpen();
    this.el = document.createElement('div');
    this.el.className = 'debug-overlay';
    this.toggle = document.createElement('button');
    this.toggle.type = 'button';
    this.toggle.className = 'debug-overlay-toggle interactive';
    this.toggle.addEventListener('click', () => this.setOpen(!this.open));
    this.body = document.createElement('div');
    this.body.className = 'debug-overlay-text';
    this.bar = document.createElement('div');
    this.bar.className = 'debug-overlay-bar';
    this.bar.appendChild(this.toggle);
    this.el.append(this.bar, this.body);
    parent.appendChild(this.el);
    this.render();
  }

  get isOpen(): boolean {
    return this.open;
  }

  setOpen(open: boolean): void {
    this.open = open;
    try {
      localStorage.setItem(OPEN_KEY, open ? '1' : '0');
    } catch {
      // Storage unavailable (private window): the toggle still works for this session.
    }
    this.lastText = '';
    this.render();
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

    if (!this.open) {
      this.render();
      return;
    }
    const held = INPUT_ACTIONS.filter((a) => this.input.isDown(a)).join(' ') || '-';
    const extra = this.info();
    const text = `${ms}ms  input ${held}${extra ? `\n${extra}` : ''}`;
    if (text !== this.lastText) {
      this.body.textContent = text;
      this.lastText = text;
    }
    this.render();
  }

  private render(): void {
    const label = `dev ${this.open ? '▾' : '▸'}  FPS ${this.fps}`;
    if (this.toggle.textContent !== label) this.toggle.textContent = label;
    this.toggle.setAttribute('aria-expanded', String(this.open));
    this.toggle.title = this.open ? 'Hide dev overlay' : 'Show dev overlay';
    this.body.hidden = !this.open;
  }

  dispose(): void {
    this.el.remove();
  }
}

function readOpen(): boolean {
  try {
    return localStorage.getItem(OPEN_KEY) === '1';
  } catch {
    return false;
  }
}
