import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { AccreditationService } from '../election/accreditation/AccreditationService';

export interface AccreditationPanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  accreditation: AccreditationService;
}

const STEP_KEYS = ['accreditation.step.register', 'accreditation.step.confirm', 'accreditation.step.verified'] as const;

/**
 * The short accreditation card: what is happening, three checklist steps that
 * light up as the verification runs, a progress bar, and the result. It only
 * mirrors `AccreditationService`; every button just calls the service.
 *
 * Visible while a run is in progress, while the success result is held, and
 * while a failure is waiting to be retried or closed. Hidden otherwise, so it
 * can never be stale after a reset.
 */
export class AccreditationPanel {
  private rootEl: HTMLDivElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private introEl: HTMLParagraphElement | null = null;
  private stepEls: HTMLLIElement[] = [];
  private barEl: HTMLDivElement | null = null;
  private fillEl: HTMLDivElement | null = null;
  private resultEl: HTMLParagraphElement | null = null;
  private retryEl: HTMLButtonElement | null = null;
  private closeEl: HTMLButtonElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly options: AccreditationPanelOptions) {
    const root = document.createElement('div');
    root.className = 'accreditation-overlay';
    root.style.display = 'none';

    const card = document.createElement('div');
    card.className = 'accreditation-card interactive';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-live', 'polite');

    const title = document.createElement('h2');
    title.className = 'accreditation-title';
    const intro = document.createElement('p');
    intro.className = 'accreditation-intro';

    const steps = document.createElement('ul');
    steps.className = 'accreditation-steps';
    for (let i = 0; i < STEP_KEYS.length; i++) {
      const li = document.createElement('li');
      li.className = 'accreditation-step';
      steps.appendChild(li);
      this.stepEls.push(li);
    }

    const bar = document.createElement('div');
    bar.className = 'accreditation-bar';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    const fill = document.createElement('div');
    fill.className = 'accreditation-bar-fill';
    bar.appendChild(fill);

    const result = document.createElement('p');
    result.className = 'accreditation-result';

    const actions = document.createElement('div');
    actions.className = 'accreditation-actions';
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.className = 'accreditation-retry';
    retry.addEventListener('click', () => options.accreditation.begin());
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'accreditation-close';
    close.addEventListener('click', () => options.accreditation.dismiss());
    actions.appendChild(retry);
    actions.appendChild(close);

    card.appendChild(title);
    card.appendChild(intro);
    card.appendChild(steps);
    card.appendChild(bar);
    card.appendChild(result);
    card.appendChild(actions);
    root.appendChild(card);
    options.parent.appendChild(root);

    this.rootEl = root;
    this.titleEl = title;
    this.introEl = intro;
    this.barEl = bar;
    this.fillEl = fill;
    this.resultEl = result;
    this.retryEl = retry;
    this.closeEl = close;

    this.unsubscribe.push(
      options.accreditation.events.on('changed', () => this.render()),
      options.i18n.events.on('languageChanged', () => this.render()),
    );
    this.render();
  }

  /** Call once per frame while the game runs: moves the bar and checklist with the verification. */
  update(): void {
    if (this.options.accreditation.status === 'in_progress') this.renderProgress();
  }

  render(): void {
    const root = this.rootEl;
    if (!root) return;
    const { i18n, accreditation } = this.options;
    const status = accreditation.status;
    const visible = accreditation.isControlLocked;

    root.style.display = visible ? 'flex' : 'none';
    root.setAttribute('data-status', status);
    if (!visible) return;

    this.titleEl!.textContent = i18n.t('accreditation.title');
    this.introEl!.textContent = i18n.t('accreditation.intro');
    this.barEl!.setAttribute('aria-label', i18n.t('accreditation.progress'));
    this.stepEls.forEach((el, i) => {
      el.textContent = i18n.t(STEP_KEYS[i]!);
    });

    this.resultEl!.textContent =
      status === 'success' ? i18n.t('accreditation.success') : status === 'failed' ? i18n.t('accreditation.failed') : '';
    this.resultEl!.style.display = status === 'in_progress' ? 'none' : 'block';

    const failed = status === 'failed';
    this.retryEl!.textContent = i18n.t('accreditation.retry');
    this.closeEl!.textContent = i18n.t('accreditation.close');
    this.retryEl!.style.display = failed ? 'block' : 'none';
    this.closeEl!.style.display = failed ? 'block' : 'none';

    this.renderProgress();
  }

  private lastProgressValue = '';
  private lastProgressStep = '';

  private renderProgress(): void {
    const { accreditation } = this.options;
    const progress = accreditation.status === 'failed' ? 0 : accreditation.progress;
    const pct = Math.round(progress * 100);
    const value = String(pct);
    if (this.lastProgressValue !== value) {
      this.lastProgressValue = value;
      this.fillEl!.style.width = `${pct}%`;
      this.barEl!.setAttribute('aria-valuenow', value);
    }
    // A step is done once its third of the run has passed; the one in progress is "active".
    const done = accreditation.status === 'success' ? STEP_KEYS.length : Math.floor(progress * STEP_KEYS.length);
    const step = `${accreditation.status}:${done}`;
    if (step === this.lastProgressStep) return;
    this.lastProgressStep = step;
    this.stepEls.forEach((el, i) => {
      el.setAttribute('data-state', i < done ? 'done' : i === done && accreditation.status === 'in_progress' ? 'active' : 'todo');
    });
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
