import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { TutorialProgression } from '../election/tutorial/TutorialProgression';

export interface TutorialPromptOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  tutorial: TutorialProgression;
}

/**
 * The tutorial's on-screen instruction card: step counter, prompt, and hint.
 * It draws whatever the tutorial's snapshot says, every time, and never keeps
 * its own copy of progress, so it cannot go stale after a skip, reset or language change.
 */
export class TutorialPrompt {
  private readonly i18n: LocalizationService;
  private readonly tutorial: TutorialProgression;

  private rootEl: HTMLDivElement | null = null;
  private progressEl: HTMLSpanElement | null = null;
  private promptEl: HTMLParagraphElement | null = null;
  private hintEl: HTMLParagraphElement | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: TutorialPromptOptions) {
    this.i18n = options.i18n;
    this.tutorial = options.tutorial;

    const root = document.createElement('div');
    root.className = 'tutorial-card';
    // Polite live region: screen readers announce each new instruction.
    root.setAttribute('role', 'status');
    root.setAttribute('aria-live', 'polite');

    const progress = document.createElement('span');
    progress.className = 'tutorial-progress';
    const prompt = document.createElement('p');
    prompt.className = 'tutorial-prompt';
    const hint = document.createElement('p');
    hint.className = 'tutorial-hint';

    root.appendChild(progress);
    root.appendChild(prompt);
    root.appendChild(hint);
    options.parent.appendChild(root);

    this.rootEl = root;
    this.progressEl = progress;
    this.promptEl = prompt;
    this.hintEl = hint;

    this.unsubscribe.push(
      this.tutorial.events.on('changed', () => this.render()),
      this.i18n.events.on('languageChanged', () => this.render()),
    );
    this.render();
  }

  render(): void {
    const root = this.rootEl;
    if (!root || !this.progressEl || !this.promptEl || !this.hintEl) return;

    const snap = this.tutorial.snapshot();
    if (snap.state !== 'active' || !snap.step) {
      root.style.display = 'none';
      root.removeAttribute('data-step');
      return;
    }

    root.style.display = 'flex';
    root.setAttribute('data-step', snap.step.id);
    this.progressEl.textContent = this.i18n.t('tutorial.progress', {
      current: snap.stepIndex + 1,
      total: snap.stepCount,
    });
    this.promptEl.textContent = this.i18n.t(snap.step.promptKey);
    this.hintEl.textContent = snap.hintVisible ? this.i18n.t(snap.step.hintKey) : '';
    this.hintEl.style.display = snap.hintVisible ? 'block' : 'none';
  }

  dispose(): void {
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.rootEl?.remove();
    this.rootEl = null;
  }
}
