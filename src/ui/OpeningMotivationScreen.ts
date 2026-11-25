import type { LocalizationService } from '../core/i18n/LocalizationService';

export interface OpeningMotivationScreenOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  onContinue?: () => void;
}

/**
 * Short Act 1 opening motivation sequence screen.
 * Grounded, hopeful, civic, restrained narrative framing the player's purpose
 * as an ordinary patriotic citizen participating in and observing the election.
 */
export class OpeningMotivationScreen {
  private readonly parent: HTMLElement;
  private readonly i18n: LocalizationService;
  private readonly onContinue?: () => void;

  private overlayEl: HTMLDivElement | null = null;
  private tagEl: HTMLSpanElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private body1El: HTMLParagraphElement | null = null;
  private body2El: HTMLParagraphElement | null = null;
  private continueBtn: HTMLButtonElement | null = null;

  private unsubLanguage: (() => void) | null = null;
  private hasCompleted = false;

  constructor(options: OpeningMotivationScreenOptions) {
    this.parent = options.parent;
    this.i18n = options.i18n;
    this.onContinue = options.onContinue;

    this.buildDOM();
    this.updateTexts();
  }

  get completed(): boolean {
    return this.hasCompleted;
  }

  reset(): void {
    this.hasCompleted = false;
  }

  show(): void {
    if (this.overlayEl) {
      this.overlayEl.style.display = 'flex';
      this.updateTexts();
      this.continueBtn?.focus();
    }
  }

  hide(): void {
    if (this.overlayEl) {
      this.overlayEl.style.display = 'none';
    }
  }

  dispose(): void {
    this.unsubLanguage?.();
    this.unsubLanguage = null;
    this.overlayEl?.remove();
    this.overlayEl = null;
  }

  private buildDOM(): void {
    const overlay = document.createElement('div');
    overlay.className = 'opening-screen-overlay interactive';
    overlay.setAttribute('role', 'region');
    overlay.setAttribute('aria-label', 'Opening Motivation');

    const card = document.createElement('div');
    card.className = 'opening-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'opening-title');

    // Badge
    const tag = document.createElement('span');
    tag.className = 'opening-badge';
    card.appendChild(tag);

    // Header
    const header = document.createElement('div');
    header.className = 'opening-header';

    const title = document.createElement('h1');
    title.id = 'opening-title';
    title.className = 'opening-title';
    header.appendChild(title);
    card.appendChild(header);

    // Narrative paragraphs
    const bodyWrap = document.createElement('div');
    bodyWrap.className = 'opening-body-wrap';

    const p1 = document.createElement('p');
    p1.className = 'opening-paragraph';
    bodyWrap.appendChild(p1);

    const p2 = document.createElement('p');
    p2.className = 'opening-paragraph secondary';
    bodyWrap.appendChild(p2);
    card.appendChild(bodyWrap);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'opening-actions';

    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'opening-continue-btn';
    continueBtn.addEventListener('click', () => {
      this.continue();
    });

    // Keyboard support: Enter / Space triggers continue
    continueBtn.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.continue();
      }
    });

    actions.appendChild(continueBtn);
    card.appendChild(actions);

    overlay.appendChild(card);
    this.parent.appendChild(overlay);

    this.overlayEl = overlay;
    this.tagEl = tag;
    this.titleEl = title;
    this.body1El = p1;
    this.body2El = p2;
    this.continueBtn = continueBtn;

    this.unsubLanguage = this.i18n.events.on('languageChanged', () => {
      this.updateTexts();
    });
  }

  private continue(): void {
    this.hasCompleted = true;
    this.hide();
    this.onContinue?.();
  }

  private updateTexts(): void {
    if (this.tagEl) this.tagEl.textContent = this.i18n.t('opening.tag');
    if (this.titleEl) this.titleEl.textContent = this.i18n.t('opening.title');
    if (this.body1El) this.body1El.textContent = this.i18n.t('opening.body1');
    if (this.body2El) this.body2El.textContent = this.i18n.t('opening.body2');
    if (this.continueBtn) this.continueBtn.textContent = this.i18n.t('opening.continue');
  }
}
