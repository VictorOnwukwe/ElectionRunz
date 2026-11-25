import {
  BODY_PRESETS,
  CLOTHING_COLORS,
  CLOTHING_PRESETS,
  HAIRSTYLE_METADATA,
  HAIRSTYLES,
  SKIN_TONE_COLORS,
  SKIN_TONES,
  type BodyPreset,
  type PlayerAppearanceConfig,
  type SkinToneId,
} from '../player/appearance';
import type { LocalizationService } from '../core/i18n/LocalizationService';
import type { SettingsStore } from '../core/settings/SettingsStore';

export interface CharacterCustomizationScreenOptions {
  parent: HTMLElement;
  settings: SettingsStore;
  i18n: LocalizationService;
  /** Fired immediately whenever an option is changed, for live 3D character preview. */
  onAppearanceChanged?: (config: PlayerAppearanceConfig) => void;
  /** Fired when the player confirms their character choice. */
  onConfirm?: (config: PlayerAppearanceConfig) => void;
  /** Fired when the player wants to go back to language selection. */
  onBack?: () => void;
}

/**
 * Character customization screen for Act 1 setup.
 * Allows choosing body preset, skin tone, hairstyle, and clothing preset.
 * Fully operable with keyboard, mouse, and touch on mobile and desktop.
 */
export class CharacterCustomizationScreen {
  private readonly parent: HTMLElement;
  private readonly settings: SettingsStore;
  private readonly i18n: LocalizationService;
  private readonly onAppearanceChanged?: (config: PlayerAppearanceConfig) => void;
  private readonly onConfirm?: (config: PlayerAppearanceConfig) => void;
  private readonly onBack?: () => void;

  private overlayEl: HTMLDivElement | null = null;
  private titleEl: HTMLHeadingElement | null = null;
  private subtitleEl: HTMLParagraphElement | null = null;
  private bodyLabelEl: HTMLSpanElement | null = null;
  private skinLabelEl: HTMLSpanElement | null = null;
  private hairLabelEl: HTMLSpanElement | null = null;
  private clothingLabelEl: HTMLSpanElement | null = null;
  private hairDisplayEl: HTMLSpanElement | null = null;
  private clothingDisplayEl: HTMLSpanElement | null = null;
  private clothingDotEl: HTMLSpanElement | null = null;
  private backBtn: HTMLButtonElement | null = null;
  private confirmBtn: HTMLButtonElement | null = null;

  private bodyButtons = new Map<BodyPreset, HTMLButtonElement>();
  private skinButtons = new Map<SkinToneId, HTMLButtonElement>();

  private config: PlayerAppearanceConfig;
  private unsubLanguage: (() => void) | null = null;

  constructor(options: CharacterCustomizationScreenOptions) {
    this.parent = options.parent;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.onAppearanceChanged = options.onAppearanceChanged;
    this.onConfirm = options.onConfirm;
    this.onBack = options.onBack;

    this.config = this.settings.getAppearance();
    this.buildDOM();
    this.updateTexts();
    this.updateSelectionState();
  }

  get currentAppearance(): PlayerAppearanceConfig {
    return { ...this.config };
  }

  setAppearance(config: PlayerAppearanceConfig): void {
    this.config = { ...config };
    this.onAppearanceChanged?.(this.config);
    this.updateTexts();
    this.updateSelectionState();
  }

  show(): void {
    if (this.overlayEl) {
      this.overlayEl.style.display = 'flex';
      this.config = this.settings.getAppearance();
      this.onAppearanceChanged?.(this.config);
      this.updateTexts();
      this.updateSelectionState();
      this.bodyButtons.get(this.config.body)?.focus();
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
    this.bodyButtons.clear();
    this.skinButtons.clear();
  }

  private buildDOM(): void {
    const overlay = document.createElement('div');
    overlay.className = 'customization-screen-overlay interactive';
    overlay.setAttribute('role', 'region');
    overlay.setAttribute('aria-label', 'Character Customization');

    const card = document.createElement('div');
    card.className = 'customization-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'customization-title');

    // Header
    const header = document.createElement('div');
    header.className = 'customization-header';

    const title = document.createElement('h1');
    title.id = 'customization-title';
    title.className = 'customization-title';
    header.appendChild(title);

    const subtitle = document.createElement('p');
    subtitle.className = 'customization-subtitle';
    header.appendChild(subtitle);
    card.appendChild(header);

    // Section 1: Body Preset
    const bodySection = document.createElement('div');
    bodySection.className = 'customization-section';

    const bodyLabel = document.createElement('span');
    bodyLabel.className = 'customization-section-label';
    bodySection.appendChild(bodyLabel);

    const bodyGrid = document.createElement('div');
    bodyGrid.className = 'customization-body-grid';
    bodyGrid.setAttribute('role', 'radiogroup');
    bodyGrid.setAttribute('aria-label', 'Body Preset');

    for (const body of BODY_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'customization-chip-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('data-body', body);

      btn.addEventListener('click', () => {
        this.updateField('body', body);
      });

      this.bodyButtons.set(body, btn);
      bodyGrid.appendChild(btn);
    }
    bodySection.appendChild(bodyGrid);
    card.appendChild(bodySection);

    // Section 2: Skin Tone
    const skinSection = document.createElement('div');
    skinSection.className = 'customization-section';

    const skinLabel = document.createElement('span');
    skinLabel.className = 'customization-section-label';
    skinSection.appendChild(skinLabel);

    const skinGrid = document.createElement('div');
    skinGrid.className = 'customization-swatches-grid';
    skinGrid.setAttribute('role', 'radiogroup');
    skinGrid.setAttribute('aria-label', 'Skin Tone');

    for (const tone of SKIN_TONES) {
      const meta = SKIN_TONE_COLORS[tone];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'customization-swatch-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-label', meta.label);
      btn.setAttribute('data-tone', tone);

      const circle = document.createElement('span');
      circle.className = 'customization-swatch-circle';
      circle.style.backgroundColor = meta.cssHex;
      circle.setAttribute('aria-hidden', 'true');
      btn.appendChild(circle);

      btn.addEventListener('click', () => {
        this.updateField('skinTone', tone);
      });

      this.skinButtons.set(tone, btn);
      skinGrid.appendChild(btn);
    }
    skinSection.appendChild(skinGrid);
    card.appendChild(skinSection);

    // Section 3: Hairstyle
    const hairSection = document.createElement('div');
    hairSection.className = 'customization-section';

    const hairLabel = document.createElement('span');
    hairLabel.className = 'customization-section-label';
    hairSection.appendChild(hairLabel);

    const hairRow = document.createElement('div');
    hairRow.className = 'customization-cycle-row';

    const hairPrevBtn = document.createElement('button');
    hairPrevBtn.type = 'button';
    hairPrevBtn.className = 'cycle-nav-btn';
    hairPrevBtn.textContent = '‹';
    hairPrevBtn.setAttribute('aria-label', 'Previous Hairstyle');
    hairPrevBtn.addEventListener('click', () => this.cycleHair(-1));

    const hairDisplay = document.createElement('span');
    hairDisplay.className = 'cycle-value-display';

    const hairNextBtn = document.createElement('button');
    hairNextBtn.type = 'button';
    hairNextBtn.className = 'cycle-nav-btn';
    hairNextBtn.textContent = '›';
    hairNextBtn.setAttribute('aria-label', 'Next Hairstyle');
    hairNextBtn.addEventListener('click', () => this.cycleHair(1));

    hairRow.appendChild(hairPrevBtn);
    hairRow.appendChild(hairDisplay);
    hairRow.appendChild(hairNextBtn);
    hairSection.appendChild(hairRow);
    card.appendChild(hairSection);

    // Section 4: Clothing Preset
    const clothingSection = document.createElement('div');
    clothingSection.className = 'customization-section';

    const clothingLabel = document.createElement('span');
    clothingLabel.className = 'customization-section-label';
    clothingSection.appendChild(clothingLabel);

    const clothingRow = document.createElement('div');
    clothingRow.className = 'customization-cycle-row';

    const clothingPrevBtn = document.createElement('button');
    clothingPrevBtn.type = 'button';
    clothingPrevBtn.className = 'cycle-nav-btn';
    clothingPrevBtn.textContent = '‹';
    clothingPrevBtn.setAttribute('aria-label', 'Previous Clothing Preset');
    clothingPrevBtn.addEventListener('click', () => this.cycleClothing(-1));

    const clothingDisplayWrap = document.createElement('div');
    clothingDisplayWrap.className = 'cycle-value-display';

    const clothingDot = document.createElement('span');
    clothingDot.className = 'clothing-preview-dot';
    clothingDot.setAttribute('aria-hidden', 'true');

    const clothingDisplay = document.createElement('span');

    clothingDisplayWrap.appendChild(clothingDot);
    clothingDisplayWrap.appendChild(clothingDisplay);

    const clothingNextBtn = document.createElement('button');
    clothingNextBtn.type = 'button';
    clothingNextBtn.className = 'cycle-nav-btn';
    clothingNextBtn.textContent = '›';
    clothingNextBtn.setAttribute('aria-label', 'Next Clothing Preset');
    clothingNextBtn.addEventListener('click', () => this.cycleClothing(1));

    clothingRow.appendChild(clothingPrevBtn);
    clothingRow.appendChild(clothingDisplayWrap);
    clothingRow.appendChild(clothingNextBtn);
    clothingSection.appendChild(clothingRow);
    card.appendChild(clothingSection);

    // Action buttons
    const actions = document.createElement('div');
    actions.className = 'customization-actions';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'customization-back-btn';
    backBtn.addEventListener('click', () => {
      this.onBack?.();
    });

    const confirmBtn = document.createElement('button');
    confirmBtn.type = 'button';
    confirmBtn.className = 'customization-confirm-btn';
    confirmBtn.addEventListener('click', () => {
      this.confirm();
    });

    actions.appendChild(backBtn);
    actions.appendChild(confirmBtn);
    card.appendChild(actions);

    overlay.appendChild(card);
    this.parent.appendChild(overlay);

    this.overlayEl = overlay;
    this.titleEl = title;
    this.subtitleEl = subtitle;
    this.bodyLabelEl = bodyLabel;
    this.skinLabelEl = skinLabel;
    this.hairLabelEl = hairLabel;
    this.clothingLabelEl = clothingLabel;
    this.hairDisplayEl = hairDisplay;
    this.clothingDisplayEl = clothingDisplay;
    this.clothingDotEl = clothingDot;
    this.backBtn = backBtn;
    this.confirmBtn = confirmBtn;

    this.unsubLanguage = this.i18n.events.on('languageChanged', () => {
      this.updateTexts();
    });
  }

  private cycleHair(delta: number): void {
    const list = HAIRSTYLES;
    const idx = list.indexOf(this.config.hair);
    const nextIdx = (idx + delta + list.length) % list.length;
    this.updateField('hair', list[nextIdx]);
  }

  private cycleClothing(delta: number): void {
    const list = CLOTHING_PRESETS;
    const idx = list.indexOf(this.config.clothing);
    const nextIdx = (idx + delta + list.length) % list.length;
    this.updateField('clothing', list[nextIdx]);
  }

  private updateField<K extends keyof PlayerAppearanceConfig>(
    field: K,
    value: PlayerAppearanceConfig[K],
  ): void {
    if (this.config[field] === value) return;
    this.config = { ...this.config, [field]: value };
    this.onAppearanceChanged?.(this.config);
    this.updateTexts();
    this.updateSelectionState();
  }

  private confirm(): void {
    this.settings.setAppearance(this.config);
    this.onConfirm?.(this.config);
  }

  private updateTexts(): void {
    if (this.titleEl) this.titleEl.textContent = this.i18n.t('customization.title');
    if (this.subtitleEl) this.subtitleEl.textContent = this.i18n.t('customization.subtitle');
    if (this.bodyLabelEl) this.bodyLabelEl.textContent = this.i18n.t('customization.body');
    if (this.skinLabelEl) this.skinLabelEl.textContent = this.i18n.t('customization.skinTone');
    if (this.hairLabelEl) this.hairLabelEl.textContent = this.i18n.t('customization.hair');
    if (this.clothingLabelEl) this.clothingLabelEl.textContent = this.i18n.t('customization.clothing');
    if (this.backBtn) this.backBtn.textContent = this.i18n.t('common.back');
    if (this.confirmBtn) this.confirmBtn.textContent = this.i18n.t('customization.confirm');

    const maleBtn = this.bodyButtons.get('male');
    if (maleBtn) maleBtn.textContent = this.i18n.t('customization.male');
    const femaleBtn = this.bodyButtons.get('female');
    if (femaleBtn) femaleBtn.textContent = this.i18n.t('customization.female');

    if (this.hairDisplayEl) {
      this.hairDisplayEl.textContent = HAIRSTYLE_METADATA[this.config.hair].label;
    }

    if (this.clothingDisplayEl) {
      const c = CLOTHING_COLORS[this.config.clothing];
      this.clothingDisplayEl.textContent = c.label;
      if (this.clothingDotEl) {
        this.clothingDotEl.style.backgroundColor = c.shirtCss;
      }
    }
  }

  private updateSelectionState(): void {
    for (const [body, btn] of this.bodyButtons.entries()) {
      const isSelected = body === this.config.body;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.classList.toggle('selected', isSelected);
    }

    for (const [tone, btn] of this.skinButtons.entries()) {
      const isSelected = tone === this.config.skinTone;
      btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
      btn.classList.toggle('selected', isSelected);
    }
  }
}
