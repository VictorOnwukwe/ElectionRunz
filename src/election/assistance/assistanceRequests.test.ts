import { describe, expect, it } from 'vitest';
import { TRANSLATIONS, type TranslationKey } from '../../core/i18n/translations';

/**
 * The three fixed, stand-alone Act 1 helpers were removed after Prompt 42 (no roster identity, no casual talk,
 * permanent help marker). Help now comes only from procedural scenarios attached to ordinary roster voters, whose
 * copy is covered by the scenario tests. What remains shared is the help card's own labels.
 */
describe('assistance card labels', () => {
  it('is localized in English and Nigerian Pidgin, with Pidgin written separately from English', () => {
    for (const key of ['assist.notNow', 'assist.talk'] as TranslationKey[]) {
      expect(TRANSLATIONS.en[key].length, `${key} en`).toBeGreaterThan(0);
      expect(TRANSLATIONS.pcm[key].length, `${key} pcm`).toBeGreaterThan(0);
      expect(TRANSLATIONS.pcm[key], `${key} differs`).not.toBe(TRANSLATIONS.en[key]);
    }
  });

  it('no longer ships copy for the removed fixed helpers', () => {
    for (const lang of ['en', 'pcm'] as const) {
      const keys = Object.keys(TRANSLATIONS[lang]);
      expect(keys.filter((k) => /^assist\.(lost|firstTime|elderly)\./.test(k))).toEqual([]);
    }
  });
});
