import { DIALOGUE_EXIT, type DialogueGraph } from '../investigation/contracts';

/** Dialogue every NPC can use: greeting, small talk and procedural questions only. No evidence, no cover effects. */
export const BASIC_DIALOGUE_ID = 'dlg_polling_unit_basic';

export const BASIC_DIALOGUE: DialogueGraph = {
  id: BASIC_DIALOGUE_ID,
  entryNodeId: 'n_greet',
  nodes: [
    {
      id: 'n_greet',
      lineKey: 'dialogue.basic.greet',
      choices: [
        { id: 'c_hello', intent: 'greeting', textKey: 'dialogue.basic.c_hello', next: 'n_hello' },
        { id: 'c_line', intent: 'general_inquiry', textKey: 'dialogue.basic.c_line', next: 'n_line' },
        { id: 'c_smooth', intent: 'general_inquiry', textKey: 'dialogue.basic.c_smooth', next: 'n_smooth' },
        { id: 'c_bye', intent: 'greeting', textKey: 'dialogue.common.bye', next: DIALOGUE_EXIT },
      ],
    },
    {
      id: 'n_hello',
      lineKey: 'dialogue.basic.hello',
      choices: [
        { id: 'c_back', intent: 'small_talk', textKey: 'dialogue.common.something_else', next: 'n_greet' },
        { id: 'c_bye', intent: 'greeting', textKey: 'dialogue.common.bye', next: DIALOGUE_EXIT },
      ],
    },
    {
      id: 'n_line',
      lineKey: 'dialogue.basic.line',
      choices: [
        { id: 'c_back', intent: 'small_talk', textKey: 'dialogue.common.something_else', next: 'n_greet' },
        { id: 'c_bye', intent: 'greeting', textKey: 'dialogue.common.bye', next: DIALOGUE_EXIT },
      ],
    },
    {
      id: 'n_smooth',
      lineKey: 'dialogue.basic.smooth',
      choices: [
        { id: 'c_back', intent: 'small_talk', textKey: 'dialogue.common.something_else', next: 'n_greet' },
        { id: 'c_bye', intent: 'greeting', textKey: 'dialogue.common.bye', next: DIALOGUE_EXIT },
      ],
    },
  ],
};

export const DIALOGUE_GRAPHS: readonly DialogueGraph[] = [BASIC_DIALOGUE];
