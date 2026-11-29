import type { ElectionClock } from '../election/clock/ElectionClock';

export interface ClockDebugPanelOptions {
  parent: HTMLElement;
  clock: ElectionClock;
}

const DEBUG_PAUSE = 'debug';
const TRACE_LIMIT = 8;

/**
 * Development-only time controls and milestone trace. It goes through the clock's own API
 * (`debugAdvance`, `pause` / `resume`) and keeps no time of its own; it redraws on clock events and
 * once per `render()` call from the game loop (cheap: text only changes when it differs).
 */
export class ClockDebugPanel {
  private readonly rootEl: HTMLDivElement;
  private readonly statusEl: HTMLDivElement;
  private readonly traceEl: HTMLDivElement;
  private readonly trace: string[] = [];
  private shown = '';
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: ClockDebugPanelOptions) {
    const { clock } = options;
    const root = document.createElement('div');
    root.className = 'clock-debug interactive';
    this.statusEl = document.createElement('div');
    root.appendChild(this.statusEl);
    const buttons = document.createElement('div');
    const add = (label: string, fn: () => void) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', fn);
      buttons.appendChild(b);
    };
    add('+1m', () => clock.debugAdvance(60));
    add('+10m', () => clock.debugAdvance(600));
    add('+30m', () => clock.debugAdvance(1800));
    add('pause/resume', () => (clock.snapshot().pauseReasons.includes(DEBUG_PAUSE) ? clock.resume(DEBUG_PAUSE) : clock.pause(DEBUG_PAUSE)));
    root.appendChild(buttons);
    this.traceEl = document.createElement('div');
    root.appendChild(this.traceEl);
    options.parent.appendChild(root);
    this.rootEl = root;
    this.unsubscribe.push(
      clock.events.on('milestone', (e) => {
        this.trace.push(`${e.id} @ ${e.atMinutes} (t+${Math.round(e.elapsedSeconds)}s)`);
        if (this.trace.length > TRACE_LIMIT) this.trace.shift();
        this.render();
      }),
      clock.events.on('reset', () => {
        this.trace.length = 0;
        this.render();
      }),
    );
    this.render();
  }

  render(): void {
    const s = this.options.clock.snapshot();
    const status = `clock ${this.options.clock.timeText} t+${Math.round(s.elapsedSeconds)}s${s.started ? '' : ' (not started)'}${s.paused ? ` PAUSED[${s.pauseReasons.join(',')}]` : ''}${s.reading ? ' reading' : ''}`;
    const trace = this.trace.join('\n');
    const key = `${status}\n${trace}`;
    if (key === this.shown) return;
    this.shown = key;
    this.statusEl.textContent = status;
    this.traceEl.textContent = trace;
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl.remove();
  }
}
