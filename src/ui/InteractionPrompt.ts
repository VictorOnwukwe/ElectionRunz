import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { InteractionSystem } from '../interaction/InteractionSystem';

export interface InteractionPromptOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  interactions: InteractionSystem;
  /** Called when the on-screen button is pressed. Wire this to the semantic `interact` action. */
  onActivate: () => void;
}

/**
 * The "what can I do here" button, plus a short message line for results such
 * as reading the notice board. The button is the touch way to `interact`; the
 * keyboard reaches the same action without it.
 */
export class InteractionPrompt {
  private readonly i18n: LocalizationService;
  private readonly interactions: InteractionSystem;

  private buttonEl: HTMLButtonElement | null = null;
  private messageEl: HTMLDivElement | null = null;
  private messageTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly unsubscribe: (() => void)[] = [];

  constructor(options: InteractionPromptOptions) {
    this.i18n = options.i18n;
    this.interactions = options.interactions;

    const message = document.createElement('div');
    message.className = 'hud-message';
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');
    message.style.display = 'none';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'interaction-prompt interactive';
    button.style.display = 'none';
    button.addEventListener('click', () => options.onActivate());

    options.parent.appendChild(message);
    options.parent.appendChild(button);
    this.messageEl = message;
    this.buttonEl = button;

    this.unsubscribe.push(
      this.interactions.events.on('focusChanged', () => this.render()),
      this.i18n.events.on('languageChanged', () => this.render()),
    );
    this.render();
  }

  render(): void {
    const button = this.buttonEl;
    if (!button) return;
    const point = this.interactions.focused;
    if (!point) {
      button.style.display = 'none';
      button.removeAttribute('data-point');
      return;
    }
    button.textContent = this.i18n.t(point.labelKey);
    button.setAttribute('data-point', point.id);
    button.style.display = 'block';
  }

  /** Whether a message is on screen right now (so callers can avoid talking over it). */
  get isShowingMessage(): boolean {
    return this.messageTimer !== null;
  }

  /** Shows a short message, replacing any current one. */
  showMessage(text: string, durationMs = 7000): void {
    if (!this.messageEl) return;
    this.clearMessage();
    this.messageEl.textContent = text;
    this.messageEl.style.display = 'block';
    this.messageTimer = setTimeout(() => this.clearMessage(), durationMs);
  }

  clearMessage(): void {
    if (this.messageTimer !== null) {
      clearTimeout(this.messageTimer);
      this.messageTimer = null;
    }
    if (this.messageEl) {
      this.messageEl.textContent = '';
      this.messageEl.style.display = 'none';
    }
  }

  dispose(): void {
    this.clearMessage();
    for (const off of this.unsubscribe) off();
    this.unsubscribe.length = 0;
    this.buttonEl?.remove();
    this.messageEl?.remove();
    this.buttonEl = null;
    this.messageEl = null;
  }
}
