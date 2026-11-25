import { describe, expect, it } from 'vitest';
import {
  DEFAULT_LANGUAGE,
  isValidLanguage,
  LANGUAGE_METADATA,
  SUPPORTED_LANGUAGES,
} from './types';
import { TRANSLATIONS } from './translations';
import { LocalizationService } from './LocalizationService';
import { i18n, t } from './index';

describe('LocalizationService and i18n', () => {
  it('defines the required supported languages', () => {
    expect(SUPPORTED_LANGUAGES).toEqual(['en', 'pcm']);
    expect(DEFAULT_LANGUAGE).toBe('en');
    expect(isValidLanguage('en')).toBe(true);
    expect(isValidLanguage('pcm')).toBe(true);
    expect(isValidLanguage('fr')).toBe(false);
    expect(isValidLanguage(123)).toBe(false);
    expect(isValidLanguage(null)).toBe(false);
  });

  it('provides language metadata', () => {
    expect(LANGUAGE_METADATA.en.label).toBe('English');
    expect(LANGUAGE_METADATA.pcm.label).toBe('Nigerian Pidgin');
  });

  it('translates required test strings in English', () => {
    const service = new LocalizationService('en');
    expect(service.t('common.continue')).toBe('Continue');
    expect(service.t('tutorial.move')).toBe('Move');
    expect(service.t('tutorial.interact')).toBe('Interact');
    expect(service.t('voting.voteCast')).toBe('Your vote has been cast.');
  });

  it('translates required test strings in natural Nigerian Pidgin', () => {
    const service = new LocalizationService('pcm');
    expect(service.t('common.continue')).toBe('Kontinue');
    expect(service.t('tutorial.move')).toBe('Waka');
    expect(service.t('tutorial.interact')).toBe('Interact');
    expect(service.t('voting.voteCast')).toBe('Your vote don enter.');
  });

  it('switches languages and emits languageChanged event', () => {
    const service = new LocalizationService('en');
    const events: { from: string; to: string }[] = [];
    service.events.on('languageChanged', (e) => events.push(e));

    const changed = service.setLanguage('pcm');
    expect(changed).toBe(true);
    expect(service.language).toBe('pcm');
    expect(service.t('tutorial.move')).toBe('Waka');
    expect(events).toEqual([{ from: 'en', to: 'pcm' }]);

    // Same language is a no-op
    const noop = service.setLanguage('pcm');
    expect(noop).toBe(false);
    expect(events.length).toBe(1);

    // Invalid language is rejected
    const invalid = service.setLanguage('fr' as never);
    expect(invalid).toBe(false);
    expect(service.language).toBe('pcm');
  });

  it('supports interpolation parameters', () => {
    const service = new LocalizationService('en');
    expect(service.t('language.current', { lang: 'English' })).toBe('Current language: English');

    service.setLanguage('pcm');
    expect(service.t('language.current', { lang: 'Pidgin' })).toBe('Language wey dey: Pidgin');
  });

  it('falls back safely to English if a key is missing in another language', () => {
    const service = new LocalizationService('pcm');
    // Test with a synthetic key present only in English
    (TRANSLATIONS.en as Record<string, string>)['test.onlyEnglish'] = 'Only in English';
    expect(service.t('test.onlyEnglish')).toBe('Only in English');
    delete (TRANSLATIONS.en as Record<string, string>)['test.onlyEnglish'];
  });

  it('returns the raw key when translation is completely missing', () => {
    const service = new LocalizationService('en');
    expect(service.t('unknown.missing.key')).toBe('unknown.missing.key');
  });

  it('provides the top-level t() function helper', () => {
    i18n.setLanguage('en');
    expect(t('tutorial.move')).toBe('Move');
    i18n.setLanguage('pcm');
    expect(t('tutorial.move')).toBe('Waka');
    i18n.setLanguage('en');
  });
});
