import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { ElectionClock } from '../election/clock/ElectionClock';

export interface ClockIndicatorOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  clock: ElectionClock;
}

/**
 * HUD readout of the election clock (fictional time). It owns no timer: `update()` is called from the
 * game loop and only touches the DOM when the displayed minute or paused state actually changes.
 */
export class ClockIndicator {
  private readonly rootEl: HTMLDivElement;
  private readonly labelEl: HTMLSpanElement;
  private readonly valueEl: HTMLSpanElement;
  private shown = '';
  private readonly unsubscribe: () => void;

  constructor(private readonly options: ClockIndicatorOptions) {
    const root = document.createElement('div');
    root.className = 'hud-clock-indicator';
    root.setAttribute('role', 'timer');
    root.setAttribute('aria-live', 'off'); // A ticking clock must not chatter at screen readers.
    this.labelEl = document.createElement('span');
    this.labelEl.className = 'hud-clock-label';
    this.valueEl = document.createElement('span');
    this.valueEl.className = 'hud-clock-value';
    root.append(this.labelEl, this.valueEl);
    options.parent.appendChild(root);
    this.rootEl = root;
    this.unsubscribe = options.i18n.events.on('languageChanged', () => {
      this.shown = '';
      this.update();
    });
    this.update();
  }

  get element(): HTMLElement {
    return this.rootEl;
  }

  update(): void {
    const { clock, i18n } = this.options;
    const started = clock.started;
    const text = `${started ? clock.timeText : '--:--'}|${clock.isPaused ? 'p' : ''}|${i18n.language}`;
    if (text === this.shown) return;
    this.shown = text;
    this.rootEl.style.display = started ? '' : 'none';
    this.rootEl.classList.toggle('paused', clock.isPaused);
    this.labelEl.textContent = clock.isPaused ? i18n.t('clock.paused') : i18n.t('clock.label');
    this.valueEl.textContent = started ? clock.timeText : '--:--';
  }

  dispose(): void {
    this.unsubscribe();
    this.rootEl.remove();
  }
}
