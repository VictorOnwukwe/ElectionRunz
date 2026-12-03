import {
  DIALOGUE_EXIT,
  type DialogueCondition,
  type DialogueGraph,
  type DialogueLineVariant,
  type RoleId,
  type TextKey,
  type TopicIntent,
} from '../investigation/contracts';

/**
 * The casual conversation every human NPC shares (Prompt 39).
 *
 * The same small graph is used for a voter in the shade, a vendor, an observer, a resident or an official: it only
 * offers greetings, small talk and ordinary polling questions, and it carries no effects at all. No one reveals
 * evidence here, nobody's cover can be affected, and no civic/readiness score is involved. A person who knows
 * something important simply keeps it for a proper investigative conversation later.
 *
 * Variety comes from line variants: the first variant whose context matches (role, personality, mood, clock, queue
 * state, whether the player has spoken before) sets the phrasing. Variants never add or hide choices, so the same
 * menu is offered to an ordinary voter, a key witness and a hidden antagonist.
 */
export const BASIC_DIALOGUE_ID = 'dlg_polling_unit_basic';

const role = (...roleIds: RoleId[]): DialogueCondition => ({ kind: 'role_is', roleIds });
const personality = (...personalityIds: string[]): DialogueCondition => ({ kind: 'personality_is', personalityIds });
const queue = (...states: ('quiet' | 'steady' | 'long' | 'closed')[]): DialogueCondition => ({ kind: 'queue_is', states });
const after = (minutes: number): DialogueCondition => ({ kind: 'clock_after', minutes });
const before = (minutes: number): DialogueCondition => ({ kind: 'not', condition: { kind: 'clock_after', minutes } });
const familiar = (value: number): DialogueCondition => ({ kind: 'familiarity_at_least', value });
const taken = (choiceId: string): DialogueCondition => ({ kind: 'choice_taken', choiceId });
const moodAbove = (): DialogueCondition => ({ kind: 'not', condition: { kind: 'mood_at_most', mood: 'concerned' } });
const moodAtMost = (mood: 'calm' | 'concerned' | 'frustrated' | 'anxious' | 'panicked'): DialogueCondition => ({
  kind: 'mood_at_most',
  mood,
});
const v = (textKey: TextKey, conditions?: readonly DialogueCondition[]): DialogueLineVariant => ({ textKey, conditions });

/** A casual reply: no effects, always cover-safe (greeting / small talk / ordinary polling question). */
const reply = (id: string, intent: TopicIntent, textKey: TextKey, next: string) => ({ id, intent, textKey, next });

export const BASIC_DIALOGUE: DialogueGraph = {
  id: BASIC_DIALOGUE_ID,
  entryNodeId: 'n_greet',
  nodes: [
    {
      id: 'n_greet',
      lineKey: 'dialogue.casual.greet.fallback',
      lineVariants: [
        // Prior encounters first: once you have spoken, people recognise you before anything else.
        v('dialogue.casual.greet.familiar', [familiar(4)]),
        v('dialogue.casual.greet.again', [familiar(1)]),
        v('dialogue.casual.greet.official', [role('official')]),
        v('dialogue.casual.greet.vendor', [role('vendor')]),
        v('dialogue.casual.greet.observer', [role('observer')]),
        v('dialogue.casual.greet.resident', [role('local_resident')]),
        v('dialogue.casual.greet.queue_closed', [queue('closed')]),
        v('dialogue.casual.greet.queue_long', [queue('long')]),
        v('dialogue.casual.greet.midday', [after(720)]),
        v('dialogue.casual.greet.morning', [before(660)]),
      ],
      choices: [
        reply('c_hello', 'greeting', 'dialogue.casual.c_hello', 'n_hello'),
        reply('c_line', 'general_inquiry', 'dialogue.casual.c_line', 'n_line'),
        reply('c_place', 'general_inquiry', 'dialogue.casual.c_place', 'n_context'),
        reply('c_bye', 'greeting', 'dialogue.casual.c_bye', 'n_farewell'),
      ],
    },
    {
      id: 'n_hello',
      lineKey: 'dialogue.casual.hello.fallback',
      lineVariants: [
        v('dialogue.casual.hello.again', [familiar(2)]),
        v('dialogue.casual.hello.tense', [moodAbove()]),
        v('dialogue.casual.hello.midday', [after(720)]),
        v('dialogue.casual.hello.observer', [role('observer')]),
        v('dialogue.casual.hello.vendor', [role('vendor')]),
        v('dialogue.casual.hello.warm', [personality('warm')]),
        v('dialogue.casual.hello.reserved', [personality('reserved')]),
        v('dialogue.casual.hello.direct', [personality('direct')]),
      ],
      choices: [
        reply('c_line', 'general_inquiry', 'dialogue.casual.c_line', 'n_line'),
        reply('c_place', 'general_inquiry', 'dialogue.casual.c_place', 'n_context'),
        reply('c_back', 'small_talk', 'dialogue.common.something_else', 'n_greet'),
        reply('c_bye', 'greeting', 'dialogue.casual.c_bye', 'n_farewell'),
      ],
    },
    {
      id: 'n_line',
      lineKey: 'dialogue.casual.line.fallback',
      lineVariants: [
        v('dialogue.casual.line.again', [familiar(2)]),
        v('dialogue.casual.line.long', [queue('long')]),
        v('dialogue.casual.line.closed', [queue('closed')]),
        v('dialogue.casual.line.steady', [queue('steady')]),
        v('dialogue.casual.line.quiet', [queue('quiet')]),
        v('dialogue.casual.line.tense', [moodAbove()]),
        v('dialogue.casual.line.direct', [personality('direct')]),
        v('dialogue.casual.line.closing', [after(840)]),
        v('dialogue.casual.line.late', [after(720)]),
      ],
      choices: [
        reply('c_hello', 'greeting', 'dialogue.casual.c_hello', 'n_hello'),
        reply('c_place', 'general_inquiry', 'dialogue.casual.c_place', 'n_context'),
        reply('c_back', 'small_talk', 'dialogue.common.something_else', 'n_greet'),
        reply('c_bye', 'greeting', 'dialogue.casual.c_bye', 'n_farewell'),
      ],
    },
    {
      id: 'n_context',
      lineKey: 'dialogue.casual.context.fallback',
      lineVariants: [
        v('dialogue.casual.context.again', [familiar(2)]),
        v('dialogue.casual.context.after_line', [taken('c_line')]),
        v('dialogue.casual.context.vendor', [role('vendor')]),
        v('dialogue.casual.context.observer', [role('observer')]),
        v('dialogue.casual.context.resident', [role('local_resident')]),
        v('dialogue.casual.context.voter', [role('voter')]),
        v('dialogue.casual.context.calm', [moodAtMost('calm')]),
        v('dialogue.casual.context.tense', [moodAbove()]),
        v('dialogue.casual.context.midday', [after(720)]),
        v('dialogue.casual.context.warm', [personality('warm')]),
        v('dialogue.casual.context.direct', [personality('direct')]),
        v('dialogue.casual.context.patient', [personality('patient')]),
      ],
      choices: [
        reply('c_hello', 'greeting', 'dialogue.casual.c_hello', 'n_hello'),
        reply('c_line', 'general_inquiry', 'dialogue.casual.c_line', 'n_line'),
        reply('c_back', 'small_talk', 'dialogue.common.something_else', 'n_greet'),
        reply('c_bye', 'greeting', 'dialogue.casual.c_bye', 'n_farewell'),
      ],
    },
    {
      id: 'n_farewell',
      lineKey: 'dialogue.casual.farewell.fallback',
      lineVariants: [
        v('dialogue.casual.farewell.familiar', [familiar(4)]),
        v('dialogue.casual.farewell.again', [familiar(1)]),
        v('dialogue.casual.farewell.tense', [moodAbove()]),
        v('dialogue.casual.farewell.official', [role('official')]),
        v('dialogue.casual.farewell.late', [after(840)]),
        v('dialogue.casual.farewell.queue', [queue('long')]),
      ],
      choices: [
        reply('c_back', 'small_talk', 'dialogue.common.something_else', 'n_greet'),
        reply('c_leave', 'greeting', 'dialogue.casual.c_leave', DIALOGUE_EXIT),
      ],
    },
  ],
};

export const DIALOGUE_GRAPHS: readonly DialogueGraph[] = [BASIC_DIALOGUE];
