import { describe, expect, it } from 'vitest';
import { TUTORIAL_STEPS } from '../../election/tutorial/tutorialSteps';
import { TRANSLATIONS } from './translations';

describe('localization parity', () => {
  it('English and Pidgin define exactly the same keys', () => {
    const en = Object.keys(TRANSLATIONS.en).sort();
    const pcm = Object.keys(TRANSLATIONS.pcm).sort();
    expect(pcm).toEqual(en);
  });

  it('every tutorial step has a prompt and hint in both languages, and Pidgin is not a copy of English', () => {
    for (const step of TUTORIAL_STEPS) {
      for (const key of [step.promptKey, step.hintKey]) {
        const en = (TRANSLATIONS.en as Record<string, string>)[key];
        const pcm = (TRANSLATIONS.pcm as Record<string, string>)[key];
        expect(en?.length).toBeGreaterThan(0);
        expect(pcm?.length).toBeGreaterThan(0);
        expect(pcm).not.toBe(en);
      }
    }
  });

  it('no step copy relies on a key name alone: touch or on-screen alternatives are named in every hint that mentions keys', () => {
    for (const step of TUTORIAL_STEPS) {
      for (const lang of ['en', 'pcm'] as const) {
        const hint = (TRANSLATIONS[lang] as Record<string, string>)[step.hintKey];
        if (/\b(press|W, A, S, D|arrow)/i.test(hint)) {
          expect(hint).toMatch(/tap|touch|phone|drag/i);
        }
      }
    }
  });
});
