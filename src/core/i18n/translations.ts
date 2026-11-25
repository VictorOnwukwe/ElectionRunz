import type { LanguageId } from './types';

/**
 * Small, restrained localization dictionary for Act 1 and core game interactions.
 * Nigerian Pidgin translations use natural, restrained civic wording.
 */
export const TRANSLATIONS = {
  en: {
    // Common / UI
    'common.continue': 'Continue',
    'common.confirm': 'Confirm',
    'common.back': 'Back',
    'common.selected': 'Selected',

    // Language selection
    'language.title': 'Select Language',
    'language.subtitle': 'Choose how you want to experience Election Day.',
    'language.prompt': 'Select a language to continue',
    'language.en': 'English',
    'language.pcm': 'Nigerian Pidgin',
    'language.current': 'Current language: {lang}',

    // Tutorial & Actions (Test strings)
    'tutorial.move': 'Move',
    'tutorial.look': 'Look',
    'tutorial.interact': 'Interact',
    'tutorial.joinQueue': 'Join Queue',

    // Election & Voting flow
    'voting.voteCast': 'Your vote has been cast.',
    'voting.ballotReceived': 'Ballot received.',
    'voting.accreditationComplete': 'Accreditation complete.',
  },
  pcm: {
    // Common / UI
    'common.continue': 'Kontinue',
    'common.confirm': 'Konfam',
    'common.back': 'Go back',
    'common.selected': 'You pick dis',

    // Language selection
    'language.title': 'Pick Your Language',
    'language.subtitle': 'Pick di language wey you wan take play Election Day.',
    'language.prompt': 'Pick one language make we continue',
    'language.en': 'English',
    'language.pcm': 'Nigerian Pidgin',
    'language.current': 'Language wey dey: {lang}',

    // Tutorial & Actions (Test strings)
    'tutorial.move': 'Waka',
    'tutorial.look': 'Look around',
    'tutorial.interact': 'Interact',
    'tutorial.joinQueue': 'Join di line',

    // Election & Voting flow
    'voting.voteCast': 'Your vote don enter.',
    'voting.ballotReceived': 'Ballot don land.',
    'voting.accreditationComplete': 'Accreditation don finish.',
  },
} as const;

export type TranslationKey = keyof (typeof TRANSLATIONS)['en'];
export type TranslationsCatalog = Record<LanguageId, Record<TranslationKey, string>>;
