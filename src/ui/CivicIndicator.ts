import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { CivicMetric } from '../election/civic/CivicMetric';

export interface CivicIndicatorOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  civic: CivicMetric;
}

/**
 * Subtle HUD indicator for the player's civic standing (Civic Courage / Public Trust).
 * Displays a quiet, restrained meter and brief flash notification when civic standing changes,
 * without distracting from the voting process or immersion.
 */
export class CivicIndicator {
  private readonly rootEl: HTMLDivElement;
  private readonly labelEl: HTMLSpanElement;
  private readonly valueEl: HTMLSpanElement;
  private readonly deltaEl: HTMLSpanElement;
  private readonly i18n: LocalizationService;
  private readonly civic: CivicMetric;
  private deltaTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: CivicIndicatorOptions) {
    this.i18n = options.i18n;
    this.civic = options.civic;

    const root = document.createElement('div');
    root.className = 'hud-civic-indicator';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');

    const icon = document.createElement('span');
    icon.className = 'hud-civic-icon';
    icon.textContent = '⚖';
    icon.setAttribute('aria-hidden', 'true');

    const label = document.createElement('span');
    label.className = 'hud-civic-label';

    const value = document.createElement('span');
    value.className = 'hud-civic-value';

    const delta = document.createElement('span');
    delta.className = 'hud-civic-delta';
    delta.style.display = 'none';

    root.appendChild(icon);
    root.appendChild(label);
    root.appendChild(value);
    root.appendChild(delta);
    options.parent.appendChild(root);

    this.rootEl = root;
    this.labelEl = label;
    this.valueEl = value;
    this.deltaEl = delta;

    this.unsubscribe.push(
      this.civic.events.on('changed', ({ value: val, delta: d }) => this.onChanged(val, d)),
      this.civic.events.on('reset', () => {
        this.clearDelta();
        this.render();
      }),
      this.i18n.events.on('languageChanged', () => this.render()),
    );

    this.render();
  }

  get element(): HTMLElement {
    return this.rootEl;
  }

  private onChanged(value: number, delta: number): void {
    this.render(value);

    if (delta !== 0) {
      if (this.deltaTimer) clearTimeout(this.deltaTimer);
      const shown = Math.round(delta * 10) / 10;
      this.deltaEl.textContent = shown > 0 ? `+${shown}` : `${shown}`;
      this.deltaEl.className = `hud-civic-delta ${delta > 0 ? 'positive' : 'negative'}`;
      this.deltaEl.style.display = 'inline-block';

      this.deltaTimer = setTimeout(() => {
        this.deltaEl.style.display = 'none';
        this.deltaTimer = null;
      }, 2500);
    }
  }

  private render(value = this.civic.value): void {
    const titleKey = this.i18n.language === 'pcm' ? 'civic.title' : 'civic.title';
    this.labelEl.textContent = this.i18n.t(titleKey);
    // Difficulty can make a change fractional (e.g. 1.5); the chip shows whole points.
    this.valueEl.textContent = `${Math.round(value)}`;
  }

  private clearDelta(): void {
    if (this.deltaTimer !== null) clearTimeout(this.deltaTimer);
    this.deltaTimer = null;
    this.deltaEl.style.display = 'none';
  }

  dispose(): void {
    this.clearDelta();
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl.remove();
  }
}
