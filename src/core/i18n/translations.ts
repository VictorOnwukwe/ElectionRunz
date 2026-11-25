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

    // Tutorial progression (Act 1)
    'tutorial.progress': 'Step {current} of {total}',
    'tutorial.step.movement.prompt': 'Walk a few steps toward the polling unit.',
    'tutorial.step.movement.hint': 'Touch: hold and drag on the left side of the screen. Keyboard: W, A, S, D or the arrow keys.',
    'tutorial.step.look.prompt': 'Look around to get your bearings.',
    'tutorial.step.look.hint': 'Touch: drag on the right side of the screen. Mouse: click and drag.',
    'tutorial.step.approach.prompt': 'Go through the gate into the polling unit.',
    'tutorial.step.approach.hint': 'Follow the road to the open gate in the wall ahead.',
    'tutorial.step.interact.prompt': 'Check the notice board just inside the gate.',
    'tutorial.step.interact.hint': 'Walk up to the white board on the left, then tap Interact or press E.',
    'tutorial.step.joinQueue.prompt': 'Join the voter queue.',
    'tutorial.step.joinQueue.hint': 'Walk to the back of the line, then tap Join queue or press E.',
    'tutorial.complete': 'You are in the queue. Wait for your turn.',

    // Interaction points
    'interaction.infoBoard': 'Check notice board',
    'interaction.infoBoard.text': 'Polling Unit 001 · Community Primary School. Accredited voters only. Join the queue and wait your turn.',
    'interaction.joinQueue': 'Join queue',
    'interaction.accreditation': 'Proceed for accreditation',
    'accreditation.title': 'Accreditation',
    'accreditation.intro': 'You are verified first. Only then do you get a ballot paper.',
    'accreditation.step.register': 'Finding you on the register',
    'accreditation.step.confirm': 'Confirming it is you',
    'accreditation.step.verified': 'Verified',
    'accreditation.progress': 'Verification progress',
    'accreditation.success': 'Verified. You can now collect your ballot paper.',
    'accreditation.failed': 'Verification did not complete. Please try again.',
    'accreditation.retry': 'Try again',
    'accreditation.close': 'Close',
    'interaction.collect_ballot': 'Collect ballot',
    'interaction.votingBooth': 'Enter voting booth',
    'official.accreditation.verified': 'Accreditation verified. Proceed to collect your ballot.',
    'official.ballot.issued': 'Official ballot paper collected. Proceed to the voting booth.',
    'queue.rejoined': 'You are back in the line, at the back. Stand on the green ring.',
    'queue.joined': 'You joined at the back. Move up to the green ring as the line moves.',
    'queue.full': 'The line is full right now. Try again in a moment.',
    'queue.drift': 'Stay close to the line or you will lose your place.',
    'queue.lost': 'You left the line and lost your place. Join again at the back.',
    'queue.atFront': 'You are at the front. Accreditation is next.',

    // Election & Voting flow
    'voting.voteCast': 'Your vote has been cast.',
    'voting.ballotReceived': 'Ballot received.',
    'voting.ballotInHand': 'Official Ballot in hand',
    'voting.objectiveBooth': 'Proceed to the private voting booth to cast your vote.',
    'voting.needBallot': 'You need an official ballot paper before entering the voting booth.',
    'voting.accreditationComplete': 'Accreditation complete.',
    'ballot.title': 'Official Ballot Paper',
    'ballot.intro': 'This is private. Mark one option, then confirm. You can cancel before you confirm.',
    'ballot.groupLabel': 'Ballot options',
    'ballot.symbol': 'Symbol',
    'ballot.confirm': 'Confirm choice',
    'ballot.cancel': 'Cancel',
    'ballot.locked': 'Your choice is locked in. Keep your ballot private.',
    'ballot.alreadyLocked': 'You have already marked your ballot.',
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

    // Tutorial progression (Act 1)
    'tutorial.progress': 'Step {current} for {total}',
    'tutorial.step.movement.prompt': 'Waka small go meet di polling unit.',
    'tutorial.step.movement.hint': 'Phone: hold and drag for di left side of di screen. Keyboard: W, A, S, D or di arrow keys.',
    'tutorial.step.look.prompt': 'Look round make you sabi where you dey.',
    'tutorial.step.look.hint': 'Phone: drag for di right side of di screen. Mouse: click and drag.',
    'tutorial.step.approach.prompt': 'Enter di gate go inside di polling unit.',
    'tutorial.step.approach.hint': 'Follow di road go di open gate for di wall wey dey front.',
    'tutorial.step.interact.prompt': 'Check di notice board wey dey inside di gate.',
    'tutorial.step.interact.hint': 'Waka go di white board for left, then tap Interact or press E.',
    'tutorial.step.joinQueue.prompt': 'Join di voters line.',
    'tutorial.step.joinQueue.hint': 'Waka go back of di line, then tap Join di line or press E.',
    'tutorial.complete': 'You don join di line. Wait for your turn.',

    // Interaction points
    'interaction.infoBoard': 'Check di notice board',
    'interaction.infoBoard.text': 'Polling Unit 001 · Community Primary School. Na only accredited voters go vote. Join di line and wait your turn.',
    'interaction.joinQueue': 'Join di line',
    'interaction.accreditation': 'Do accreditation',
    'accreditation.title': 'Accreditation',
    'accreditation.intro': 'Dem go verify you first. Na after dat dem go give you ballot paper.',
    'accreditation.step.register': 'We dey find you for di register',
    'accreditation.step.confirm': 'We dey confirm say na you',
    'accreditation.step.verified': 'Dem don verify you',
    'accreditation.progress': 'How far di verification don reach',
    'accreditation.success': 'Dem don verify you. You fit go collect ballot paper now.',
    'accreditation.failed': 'Verification no complete. Abeg try again.',
    'accreditation.retry': 'Try again',
    'accreditation.close': 'Close',
    'interaction.collect_ballot': 'Collect ballot paper',
    'interaction.votingBooth': 'Enter voting booth',
    'official.accreditation.verified': 'Accreditation don verify. Go collect your ballot.',
    'official.ballot.issued': 'You don collect official ballot paper. Go di voting booth.',
    'queue.rejoined': 'You don come back for di line, for di back. Stand for di green ring.',
    'queue.joined': 'You don join for di back. Waka go di green ring as di line dey move.',
    'queue.full': 'Di line don full for now. Try again small time.',
    'queue.drift': 'Stay near di line or you go lose your place.',
    'queue.lost': 'You comot from di line and lose your place. Join again for di back.',
    'queue.atFront': 'You don reach di front. Accreditation na next.',

    // Election & Voting flow
    'voting.voteCast': 'Your vote don enter.',
    'voting.ballotReceived': 'Ballot don land.',
    'voting.ballotInHand': 'Official Ballot dey your hand',
    'voting.objectiveBooth': 'Waka go di secret voting booth make you vote.',
    'voting.needBallot': 'You need official ballot paper before you enter voting booth.',
    'voting.accreditationComplete': 'Accreditation don finish.',
    'ballot.title': 'Official Ballot Paper',
    'ballot.intro': 'Dis one na private. Mark one option, then konfam. You fit cancel before you konfam.',
    'ballot.groupLabel': 'Ballot options',
    'ballot.symbol': 'Symbol',
    'ballot.confirm': 'Konfam choice',
    'ballot.cancel': 'Cancel',
    'ballot.locked': 'Your choice don lock. Keep your ballot private.',
    'ballot.alreadyLocked': 'You don mark your ballot already.',
  },
} as const;

export type TranslationKey = keyof (typeof TRANSLATIONS)['en'];
export type TranslationsCatalog = Record<LanguageId, Record<TranslationKey, string>>;
