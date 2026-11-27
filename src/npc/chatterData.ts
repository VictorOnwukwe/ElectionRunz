import type { LanguageId } from '../core/i18n/types';

export type ChatterCategory = 'waiting' | 'heat' | 'queue_movement' | 'first_timer' | 'small_talk' | 'observation';

export interface ChatterItem {
  readonly id: string;
  readonly category: ChatterCategory;
  /** Fictional context weight or condition if needed */
  readonly text: Record<LanguageId, string>;
}

/**
 * Fictional, politically neutral ambient NPC chatter for Act 1.
 * Focuses on:
 * - Waiting patiently
 * - The morning heat and sun
 * - Queue movement and pacing
 * - First-time voting curiosity / orientation
 * - Polite civic small talk
 *
 * NO candidate praise, party persuasion, real names, or real politicians.
 */
export const ACT_1_CHATTER: readonly ChatterItem[] = [
  // Waiting
  {
    id: 'wait_01',
    category: 'waiting',
    text: {
      en: 'The line is long, but at least it is moving steady.',
      pcm: 'Di line long small, but at least e dey move small small.',
    },
  },
  {
    id: 'wait_02',
    category: 'waiting',
    text: {
      en: 'Patience is everything today. We must vote before leaving.',
      pcm: 'Patience na key today. We must vote before we go house.',
    },
  },
  {
    id: 'wait_03',
    category: 'waiting',
    text: {
      en: 'Make sure your card is ready in hand so we don’t delay.',
      pcm: 'Hold your card well for hand make person no delay di line.',
    },
  },
  {
    id: 'wait_04',
    category: 'waiting',
    text: {
      en: 'Nobody should jump queue, we all came out early.',
      pcm: 'Make nobody jump line o, na early morning we all come.',
    },
  },

  // Heat / Sun
  {
    id: 'heat_01',
    category: 'heat',
    text: {
      en: 'The sun is already climbing. Good thing there is some shade.',
      pcm: 'Di sun don start to show face. Better thing say shade dey.',
    },
  },
  {
    id: 'heat_02',
    category: 'heat',
    text: {
      en: 'I should have brought extra water from the house.',
      pcm: 'I suppose carry extra water come from house o.',
    },
  },
  {
    id: 'heat_03',
    category: 'heat',
    text: {
      en: 'Whoever set up this canopy really tried for us.',
      pcm: 'Person wey arrange this canopy really try for us.',
    },
  },

  // Queue movement
  {
    id: 'movement_01',
    category: 'queue_movement',
    text: {
      en: 'Step forward small, the front has cleared.',
      pcm: 'Move body forward small, front don clear.',
    },
  },
  {
    id: 'movement_02',
    category: 'queue_movement',
    text: {
      en: 'The officials are fast with the machine today.',
      pcm: 'Di officials fast with di machine today o.',
    },
  },
  {
    id: 'movement_03',
    category: 'queue_movement',
    text: {
      en: 'One by one, everyone will reach their turn.',
      pcm: 'One by one, everybody go reach front.',
    },
  },

  // First-time voter / orientation
  {
    id: 'first_time_01',
    category: 'first_timer',
    text: {
      en: 'Once you verify with the machine, you collect paper and fold it private.',
      pcm: 'Once you do verification, collect paper, fold am well for secret.',
    },
  },
  {
    id: 'first_time_02',
    category: 'first_timer',
    text: {
      en: 'This is my first time voting here, school compound is peaceful.',
      pcm: 'Na my first time to vote for here, di school compound quiet.',
    },
  },
  {
    id: 'first_time_03',
    category: 'first_timer',
    text: {
      en: 'Your choice is your secret. Nobody should look over your shoulder.',
      pcm: 'Your choice na your secret. Make nobody look your paper.',
    },
  },

  // Small talk
  {
    id: 'small_talk_01',
    category: 'small_talk',
    text: {
      en: 'Good morning neighbor, I didn’t see you at the gate.',
      pcm: 'Morning neighbor, I no even see you for gate.',
    },
  },
  {
    id: 'small_talk_02',
    category: 'small_talk',
    text: {
      en: 'After I cast my ballot, I will stay around under the tree to observe.',
      pcm: 'Once I drop ballot, I go stay small under tree observe di count.',
    },
  },
  {
    id: 'small_talk_03',
    category: 'small_talk',
    text: {
      en: 'The road outside is calm today, people really came to vote.',
      pcm: 'Di road outside calm today, people really come out to vote.',
    },
  },
];

/** Mild, neutral grumbling while the accreditation device is down. Never blames anyone. */
export const DELAY_CHATTER: readonly ChatterItem[] = [
  {
    id: 'delay_01',
    category: 'waiting',
    text: {
      en: 'The device is slow today. We will wait; it is only a small delay.',
      pcm: 'Di device dey slow today. We go wait; na small delay.',
    },
  },
  {
    id: 'delay_02',
    category: 'waiting',
    text: {
      en: 'Hopefully they fix it soon. The line is patient.',
      pcm: 'Hope say dem go fix am soon. Di line dey patient.',
    },
  },
];
