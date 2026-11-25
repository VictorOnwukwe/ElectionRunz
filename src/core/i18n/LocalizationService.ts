import { TypedEmitter } from '../TypedEmitter';
import {
  DEFAULT_LANGUAGE,
  isValidLanguage,
  type LanguageId,
} from './types';
import { TRANSLATIONS, type TranslationKey } from './translations';

export interface LocalizationEvents {
  languageChanged: {
    readonly from: LanguageId;
    readonly to: LanguageId;
  };
}

export type InterpolationParams = Record<string, string | number>;

/**
 * Localization lookup mechanism providing a clean t("key") API with language
 * switching, safe fallback to English, and string interpolation support.
 */
export class LocalizationService {
  readonly events = new TypedEmitter<LocalizationEvents>();
  private currentLanguage: LanguageId;

  constructor(initialLanguage?: LanguageId) {
    this.currentLanguage = isValidLanguage(initialLanguage) ? initialLanguage : DEFAULT_LANGUAGE;
  }

  get language(): LanguageId {
    return this.currentLanguage;
  }

  /**
   * Sets the active language. Emits 'languageChanged' if the language changed.
   * Returns true if changed, false if invalid or identical.
   */
  setLanguage(language: LanguageId): boolean {
    if (!isValidLanguage(language)) return false;
    if (this.currentLanguage === language) return false;

    const from = this.currentLanguage;
    this.currentLanguage = language;
    this.events.emit('languageChanged', { from, to: language });
    return true;
  }

  /**
   * Looks up the translated string for the current language.
   * Falls back safely to English if the key is missing in the current language,
   * or returns the key if completely missing.
   *
   * @param key Dot-notated translation key
   * @param params Optional key-value substitutions for tokens like `{name}`
   */
  t(key: TranslationKey | string, params?: InterpolationParams): string {
    const langDict = TRANSLATIONS[this.currentLanguage] as Record<string, string> | undefined;
    const defaultDict = TRANSLATIONS[DEFAULT_LANGUAGE] as Record<string, string>;

    let text = langDict?.[key] ?? defaultDict[key] ?? key;

    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }

    return text;
  }

  dispose(): void {
    this.events.clear();
  }
}
