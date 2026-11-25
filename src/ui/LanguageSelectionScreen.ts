import {
  LANGUAGE_METADATA,
  SUPPORTED_LANGUAGES,
  type LanguageId,
} from '../core/i18n/types';
import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { SettingsStore } from '../core/settings/SettingsStore';

export interface LanguageSelectionScreenOptions {
  /** Parent HUD element where the screen is mounted. */
  parent: HTMLElement;
  settings: SettingsStore;
  i18n: LocalizationService;
  /** Invoked when the player confirms their language choice. */
  onConfirm?: (lang: LanguageId) => void;
}

/**
 * Minimal language selection screen shown during Act 1 setup or settings.
 * Supports keyboard (Tab, Arrows, Enter, Space), mouse, and touch.
 * Designed to fit narrow mobile screens (>=320px) without horizontal overflow.
 */
export class LanguageSelectionScreen {
  private readonly parent: HTMLElement;
  private readonly settings: SettingsStore;
  private readonly i18n: LocalizationService;
  private readonly onConfirm?: (lang: LanguageId) => void;

  private overlayEl: HTMLDivElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private subtitleEl: HTMLParagraphElement | null = null;
  private continueBtn: HTMLButtonElement | null = null;
  private optionButtons = new Map<LanguageId, HTMLButtonElement>();

  private selectedLanguage: LanguageId;
  private unsubLanguage: (() => void) | null = null;

  constructor(options: LanguageSelectionScreenOptions) {
    this.parent = options.parent;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.onConfirm = options.onConfirm;

    // Preload current setting
    this.selectedLanguage = this.settings.getLanguage();
    this.buildDOM();
    this.updateTexts();
    this.updateSelectionState();
  }

  get currentSelectedLanguage(): LanguageId {
    return this.selectedLanguage;
  }

  /**
   * Switches the active selection and previews it in the UI and i18n service.
   */
  selectLanguage(lang: LanguageId): void {
    if (this.selectedLanguage === lang) return;
    this.selectedLanguage = lang;
    this.i18n.setLanguage(lang);
    this.updateTexts();
    this.updateSelectionState();
  }

  /**
   * Confirms the language choice, writes to persistent settings, and calls onConfirm.
   */
  confirm(): void {
    this.settings.setLanguage(this.selectedLanguage);
    this.i18n.setLanguage(this.selectedLanguage);
    this.onConfirm?.(this.selectedLanguage);
  }

  show(): void {
    if (this.overlayEl) {
      this.overlayEl.style.display = 'flex';
      // Preload current persisted value upon re-opening
      this.selectedLanguage = this.settings.getLanguage();
      this.updateTexts();
      this.updateSelectionState();
      const currentBtn = this.optionButtons.get(this.selectedLanguage);
      currentBtn?.focus();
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
    this.optionButtons.clear();
  }

  private buildDOM(): void {
    const overlay = document.createElement('div');
    overlay.className = 'language-screen-overlay interactive';
    overlay.setAttribute('role', 'region');
    overlay.setAttribute('aria-label', 'Language Selection');

    const card = document.createElement('div');
    card.className = 'language-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'language-title');

    // Header
    const header = document.createElement('div');
    header.className = 'language-header';

    const title = document.createElement('h1');
    title.id = 'language-title';
    title.className = 'language-title';
    header.appendChild(title);

    const subtitle = document.createElement('p');
    subtitle.className = 'language-subtitle';
    header.appendChild(subtitle);
    card.appendChild(header);

    // Options group
    const group = document.createElement('div');
    group.className = 'language-options-group';
    group.setAttribute('role', 'radiogroup');
    group.setAttribute('aria-label', 'Choose language');

    for (const lang of SUPPORTED_LANGUAGES) {
      const meta = LANGUAGE_METADATA[lang];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'language-option-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', lang === this.selectedLanguage ? 'true' : 'false');
      btn.setAttribute('data-lang', lang);

      const textWrap = document.createElement('div');
      textWrap.className = 'language-option-text';

      const label = document.createElement('span');
      label.className = 'language-label';
      label.textContent = meta.label;
      textWrap.appendChild(label);

      const sublabel = document.createElement('span');
      sublabel.className = 'language-sublabel';
      textWrap.appendChild(sublabel);

      const radio = document.createElement('span');
      radio.className = 'radio-circle';
      radio.setAttribute('aria-hidden', 'true');

      btn.appendChild(textWrap);
      btn.appendChild(radio);

      btn.addEventListener('click', () => {
        this.selectLanguage(lang);
      });

      btn.addEventListener('keydown', (e) => {
        this.handleOptionKeyDown(e, lang);
      });

      this.optionButtons.set(lang, btn);
      group.appendChild(btn);
    }

    card.appendChild(group);

    // Actions
    const actions = document.createElement('div');
    actions.className = 'language-actions';

    const continueBtn = document.createElement('button');
    continueBtn.type = 'button';
    continueBtn.className = 'language-continue-btn';
    continueBtn.addEventListener('click', () => {
      this.confirm();
    });

    actions.appendChild(continueBtn);
    card.appendChild(actions);

    overlay.appendChild(card);
    this.parent.appendChild(overlay);

    this.overlayEl = overlay;
    this.titleEl = title;
    this.subtitleEl = subtitle;
    this.continueBtn = continueBtn;

    // Listen for external i18n changes if any
    this.unsubLanguage = this.i18n.events.on('languageChanged', () => {
      this.updateTexts();
    });
  }

  private handleOptionKeyDown(e: KeyboardEvent, currentLang: LanguageId): void {
    const list = SUPPORTED_LANGUAGES;
    const currentIndex = list.indexOf(currentLang);

    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
      e.preventDefault();
      const nextLang = list[(currentIndex + 1) % list.length];
      this.selectLanguage(nextLang);
      this.optionButtons.get(nextLang)?.focus();
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevLang = list[(currentIndex - 1 + list.length) % list.length];
      this.selectLanguage(prevLang);
      this.optionButtons.get(prevLang)?.focus();
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      this.selectLanguage(currentLang);
    }
  }

  private updateTexts(): void {
    if (this.titleEl) {
      this.titleEl.textContent = this.i18n.t('language.title');
    }
    if (this.subtitleEl) {
      this.subtitleEl.textContent = this.i18n.t('language.subtitle');
    }
    if (this.continueBtn) {
      this.continueBtn.textContent = this.i18n.t('common.continue');
    }

    for (const [lang, btn] of this.optionButtons.entries()) {
      const sublabel = btn.querySelector('.language-sublabel');
      if (sublabel) {
        if (lang === this.selectedLanguage) {
          sublabel.textContent = this.i18n.t('common.selected');
        } else {
          sublabel.textContent = lang === 'pcm' ? 'Naijá' : 'Standard';
        }
      }
    }
  }

  private updateSelectionState(): void {
    for (const [lang, btn] of this.optionButtons.entries()) {
      const isSelected = lang === this.selectedLanguage;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.classList.toggle('selected', isSelected);
    }
  }
}
