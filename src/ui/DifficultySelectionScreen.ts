import { DEFAULT_DIFFICULTY, DIFFICULTY_LEVELS, type DifficultyLevel } from '../core/difficulty/difficultyProfiles';
import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { TranslationKey } from '../core/i18n/translations';

export interface DifficultySelectionScreenOptions {
  parent: HTMLElement;
  i18n: LocalizationService;
  /** The level shown as chosen when the screen opens (the persisted choice). */
  current: () => DifficultyLevel;
  onConfirm: (level: DifficultyLevel) => void;
  onBack?: () => void;
}

/**
 * Setup step: pick Guided / Standard / High Pressure. Three equal cards in a radio group; Standard is marked
 * as recommended. Keyboard (arrows, Enter, Space, Tab), mouse and touch. Reuses the language screen's layout
 * classes so it behaves the same on narrow and short screens.
 */
export class DifficultySelectionScreen {
  private overlayEl: HTMLDivElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private subtitleEl: HTMLParagraphElement | null = null;
  private continueBtn: HTMLButtonElement | null = null;
  private backBtn: HTMLButtonElement | null = null;
  private readonly optionButtons = new Map<DifficultyLevel, HTMLButtonElement>();
  private readonly optionTexts = new Map<DifficultyLevel, { label: HTMLElement; desc: HTMLElement; badge: HTMLElement | null }>();
  private selected: DifficultyLevel;
  private unsubLanguage: (() => void) | null = null;

  constructor(private readonly options: DifficultySelectionScreenOptions) {
    this.selected = options.current() ?? DEFAULT_DIFFICULTY;
    this.buildDOM();
    this.updateTexts();
    this.updateSelectionState();
    this.hide();
  }

  get currentSelection(): DifficultyLevel {
    return this.selected;
  }

  get isVisible(): boolean {
    return !!this.overlayEl && this.overlayEl.style.display !== 'none';
  }

  select(level: DifficultyLevel): void {
    this.selected = level;
    this.updateTexts();
    this.updateSelectionState();
  }

  confirm(): void {
    this.options.onConfirm(this.selected);
  }

  show(): void {
    if (!this.overlayEl) return;
    this.selected = this.options.current();
    this.updateTexts();
    this.updateSelectionState();
    this.overlayEl.style.display = 'flex';
    this.optionButtons.get(this.selected)?.focus();
  }

  hide(): void {
    if (this.overlayEl) this.overlayEl.style.display = 'none';
  }

  dispose(): void {
    this.unsubLanguage?.();
    this.unsubLanguage = null;
    this.overlayEl?.remove();
    this.overlayEl = null;
    this.optionButtons.clear();
    this.optionTexts.clear();
  }

  private buildDOM(): void {
    const overlay = document.createElement('div');
    overlay.className = 'language-screen-overlay difficulty-screen-overlay interactive';
    overlay.setAttribute('role', 'region');
    overlay.setAttribute('aria-label', 'Difficulty Selection');

    const card = document.createElement('div');
    card.className = 'language-card difficulty-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'difficulty-title');

    const header = document.createElement('div');
    header.className = 'language-header';
    const title = document.createElement('h1');
    title.id = 'difficulty-title';
    title.className = 'language-title';
    const subtitle = document.createElement('p');
    subtitle.className = 'language-subtitle';
    header.appendChild(title);
    header.appendChild(subtitle);
    card.appendChild(header);

    const group = document.createElement('div');
    group.className = 'language-options-group';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-labelledby', 'difficulty-title');

    for (const level of DIFFICULTY_LEVELS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'language-option-btn difficulty-option-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-difficulty', level);

      const textWrap = document.createElement('div');
      textWrap.className = 'language-option-text';
      const labelRow = document.createElement('span');
      labelRow.className = 'difficulty-label-row';
      const label = document.createElement('span');
      label.className = 'language-label difficulty-label';
      labelRow.appendChild(label);
      let badge: HTMLElement | null = null;
      if (level === DEFAULT_DIFFICULTY) {
        badge = document.createElement('span');
        badge.className = 'difficulty-recommended';
        labelRow.appendChild(badge);
      }
      const desc = document.createElement('span');
      desc.className = 'language-sublabel difficulty-description';
      textWrap.appendChild(labelRow);
      textWrap.appendChild(desc);

      const radio = document.createElement('span');
      radio.className = 'radio-circle';
      radio.setAttribute('aria-hidden', 'true');
      btn.appendChild(textWrap);
      btn.appendChild(radio);

      btn.addEventListener('click', () => this.select(level));
      btn.addEventListener('keydown', (e) => this.handleKey(e, level));
      this.optionButtons.set(level, btn);
      this.optionTexts.set(level, { label, desc, badge });
      group.appendChild(btn);
    }
    card.appendChild(group);

    const actions = document.createElement('div');
    actions.className = 'language-actions';
    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'language-continue-btn difficulty-continue-btn';
    continueBtn.addEventListener('click', () => this.confirm());
    actions.appendChild(continueBtn);
    if (this.options.onBack) {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'difficulty-back-btn';
      back.addEventListener('click', () => this.options.onBack?.());
      actions.appendChild(back);
      this.backBtn = back;
    }
    card.appendChild(actions);

    overlay.appendChild(card);
    this.options.parent.appendChild(overlay);
    this.overlayEl = overlay;
    this.titleEl = title;
    this.subtitleEl = subtitle;
    this.continueBtn = continueBtn;
    this.unsubLanguage = this.options.i18n.events.on('languageChanged', () => this.updateTexts());
  }

  private handleKey(e: KeyboardEvent, level: DifficultyLevel): void {
    const list = DIFFICULTY_LEVELS;
    const i = list.indexOf(level);
    let next: DifficultyLevel | null = null;
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = list[(i + 1) % list.length]!;
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = list[(i - 1 + list.length) % list.length]!;
    else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.select(level);
      return;
    }
    if (!next) return;
    e.preventDefault();
    this.select(next);
    this.optionButtons.get(next)?.focus();
  }

  private updateTexts(): void {
    const t = (k: TranslationKey) => this.options.i18n.t(k);
    if (this.titleEl) this.titleEl.textContent = t('difficulty.title');
    if (this.subtitleEl) this.subtitleEl.textContent = t('difficulty.subtitle');
    if (this.continueBtn) this.continueBtn.textContent = t('common.continue');
    if (this.backBtn) this.backBtn.textContent = t('common.back');
    for (const [level, { label, desc, badge }] of this.optionTexts) {
      label.textContent = t(`difficulty.${level}.label` as TranslationKey);
      desc.textContent = t(`difficulty.${level}.description` as TranslationKey);
      if (badge) badge.textContent = t('difficulty.recommended');
    }
  }

  private updateSelectionState(): void {
    for (const [level, btn] of this.optionButtons) {
      const on = level === this.selected;
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
      btn.tabIndex = on ? 0 : -1;
      btn.classList.toggle('selected', on);
    }
  }
}
