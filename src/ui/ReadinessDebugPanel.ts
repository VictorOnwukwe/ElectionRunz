import { READINESS_DIMENSIONS, type PollingUnitReadiness } from '../election/readiness/PollingUnitReadiness';

export interface ReadinessDebugPanelOptions {
  parent: HTMLElement;
  readiness: PollingUnitReadiness;
  /** Points one +/- press moves a dimension (before difficulty scaling). */
  step?: number;
}

/**
 * Development-only view of Polling Unit Readiness: overall score and band, each dimension, and +/-
 * buttons that go through the service's own `improve` / `degrade` (reason `debug`). It holds no
 * readiness state of its own and redraws only when the service says something changed.
 */
export class ReadinessDebugPanel {
  private rootEl: HTMLDivElement | null = null;
  private readonly rows = new Map<string, HTMLSpanElement>();
  private headerEl: HTMLDivElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: ReadinessDebugPanelOptions) {
    const step = options.step ?? 10;
    const root = document.createElement('div');
    root.className = 'readiness-debug interactive';
    const header = document.createElement('div');
    header.className = 'readiness-debug-header';
    root.appendChild(header);
    for (const d of READINESS_DIMENSIONS) {
      const row = document.createElement('div');
      row.className = `readiness-debug-row readiness-debug-${d}`;
      const value = document.createElement('span');
      value.className = 'readiness-debug-value';
      row.appendChild(value);
      for (const [label, fn] of [
        ['-', () => options.readiness.degrade(d, step, 'debug')],
        ['+', () => options.readiness.improve(d, step, 'debug')],
      ] as const) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.title = `${label === '+' ? 'Improve' : 'Degrade'} ${d}`;
        b.addEventListener('click', () => fn());
        row.appendChild(b);
      }
      root.appendChild(row);
      this.rows.set(d, value);
    }
    options.parent.appendChild(root);
    this.rootEl = root;
    this.headerEl = header;
    const render = () => this.render();
    this.unsubscribe.push(
      options.readiness.events.on('changed', render),
      options.readiness.events.on('reset', render),
      options.readiness.events.on('restored', render),
    );
    this.render();
  }

  render(): void {
    if (!this.headerEl) return;
    const s = this.options.readiness.snapshot();
    this.headerEl.textContent = `Readiness ${s.score.toFixed(1)} (${s.band})`;
    for (const d of READINESS_DIMENSIONS) {
      const el = this.rows.get(d);
      if (el) el.textContent = `${d.padEnd(21, ' ')}${s.dimensions[d].toFixed(0).padStart(3, ' ')} `;
    }
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
    this.headerEl = null;
    this.rows.clear();
  }
}
