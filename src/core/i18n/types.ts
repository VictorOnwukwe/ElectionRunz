export const SUPPORTED_LANGUAGES = ['en', 'pcm'] as const;

export type LanguageId = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: LanguageId = 'en';

export interface LanguageInfo {
  readonly id: LanguageId;
  /** Name in English */
  readonly label: string;
  /** Name in the language itself */
  readonly nativeLabel: string;
}

export const LANGUAGE_METADATA: Record<LanguageId, LanguageInfo> = {
  en: {
    id: 'en',
    label: 'English',
    nativeLabel: 'English',
  },
  pcm: {
    id: 'pcm',
    label: 'Nigerian Pidgin',
    nativeLabel: 'Nigerian Pidgin',
  },
};

/**
 * Validates that an unknown value is one of the supported language IDs.
 * Protects against invalid, stale, or malformed storage inputs.
 */
export function isValidLanguage(val: unknown): val is LanguageId {
  return typeof val === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(val);
}
