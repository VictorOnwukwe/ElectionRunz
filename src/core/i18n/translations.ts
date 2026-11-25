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

    // Character customization
    'customization.title': 'Character Appearance',
    'customization.subtitle': 'Choose your appearance for Election Day.',
    'customization.body': 'Body',
    'customization.male': 'Male',
    'customization.female': 'Female',
    'customization.skinTone': 'Skin Tone',
    'customization.hair': 'Hairstyle',
    'customization.clothing': 'Clothing',
    'customization.confirm': 'Confirm & Continue',

    // Opening motivation sequence
    'opening.tag': 'Act 1 — Arrive and Vote',
    'opening.title': 'Election Morning',
    'opening.body1': 'Today is election day. You arrive at your polling unit not as a party operative or a partisan activist, but as an ordinary citizen who cares about this country.',
    'opening.body2': 'Your plan is simple: accredit, cast your ballot peacefully in private, and stay to observe the count. The democratic process is only as strong as the people who show up to protect its integrity.',
    'opening.continue': 'Begin Election Day',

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

    // Character customization
    'customization.title': 'How You Wan Look',
    'customization.subtitle': 'Pick how you wan appear for Election Day.',
    'customization.body': 'Bodi',
    'customization.male': 'Man',
    'customization.female': 'Woman',
    'customization.skinTone': 'Skin Color',
    'customization.hair': 'Hair Style',
    'customization.clothing': 'Cloth',
    'customization.confirm': 'Konfam & Kontinue',

    // Opening motivation sequence
    'opening.tag': 'Act 1 — Reach & Vote',
    'opening.title': 'Election Morning',
    'opening.body1': 'Today na election day. You reach your polling unit not as party member or person wey dey carry party for head, but as ordinary citizen wey love this country.',
    'opening.body2': 'Your plan clear: do accreditation, vote for secret peacefully, and stand ground to observe di count. Di election dey work well when correct citizens show up to protect am.',
    'opening.continue': 'Start Election Day',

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
