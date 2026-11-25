import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { Act1Completion } from '../election/completion/Act1Completion';

export interface Act1CompletionPanelOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  completion: Act1Completion;
}

/**
 * The short "Your vote is cast. Election Day continues." card. It never covers
 * the screen and never takes control: the player keeps moving while it is up.
 * It closes on its own after a few seconds or when the player taps/clicks OK.
 */
export class Act1CompletionPanel {
  private rootEl: HTMLDivElement | null = null;
  private eyebrowEl: HTMLParagraphElement | null = null;
  private lineOneEl: HTMLParagraphElement | null = null;
  private lineTwoEl: HTMLParagraphElement | null = null;
  private okEl: HTMLButtonElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(private readonly opts: Act1CompletionPanelOptions) {
    const root = document.createElement('div');
    root.className = 'act-complete interactive';
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');
    root.style.display = 'none';

    const eyebrow = document.createElement('p');
    eyebrow.className = 'act-complete-eyebrow';
    const one = document.createElement('p');
    one.className = 'act-complete-line act-complete-line-main';
    const two = document.createElement('p');
    two.className = 'act-complete-line';
    const ok = document.createElement('button');
    ok.type = 'button';
    ok.className = 'act-complete-ok';
    ok.addEventListener('click', () => opts.completion.dismissMessage());

    root.appendChild(eyebrow);
    root.appendChild(one);
    root.appendChild(two);
    root.appendChild(ok);
    opts.parent.appendChild(root);

    this.rootEl = root;
    this.eyebrowEl = eyebrow;
    this.lineOneEl = one;
    this.lineTwoEl = two;
    this.okEl = ok;

    this.unsubscribe.push(
      opts.completion.events.on('changed', () => this.render()),
      opts.i18n.events.on('languageChanged', () => this.render()),
    );
    this.render();
  }

  render(): void {
    const root = this.rootEl;
    if (!root) return;
    const { i18n, completion } = this.opts;
    const visible = completion.isMessageVisible;
    root.style.display = visible ? 'flex' : 'none';
    if (!visible) return;
    this.eyebrowEl!.textContent = i18n.t('act1.complete.eyebrow');
    this.lineOneEl!.textContent = i18n.t('act1.complete.main');
    this.lineTwoEl!.textContent = i18n.t('act1.complete.sub');
    this.okEl!.textContent = i18n.t('act1.complete.ok');
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
