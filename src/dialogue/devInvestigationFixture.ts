import { DIALOGUE_EXIT, type DialogueGraph, type KnowledgeId } from '../investigation/contracts';

/**
 * DEVELOPMENT FIXTURE ONLY (Prompt 43). A stand-in investigative conversation so cover and the scenario revision can
 * be exercised in the real dialogue panel before authored investigation chains exist (Prompt 53 replaces it).
 * Registered with the dialogue engine only in DEV builds and opened only from the dev scenario panel
 * ("Investigate nearest"); production builds never import it.
 *
 * Every choice is a real, validated graph choice: the greeting is cover-safe and carries no effects; the
 * investigative question carries a light cover signal, the sensitive one a heavy signal. Whether anything is
 * disclosed depends only on what the person holds in the running scenario variant (the menu is the same for
 * everyone), and cover moves only if the person is the hidden antagonist.
 */
export const DEV_INVESTIGATION_DIALOGUE_ID = 'dlg_dev_investigation';

/** Knowledge ids the generator issues (`know_<slot>` and the revision's `know_<slot>_r1`). */
const VISITOR_KNOWLEDGE: readonly KnowledgeId[] = ['know_witness_a', 'know_witness_b', 'know_witness_c', 'know_echo'];
const PURPOSE_KNOWLEDGE: readonly KnowledgeId[] = ['know_insider', 'know_confirmer', 'know_decoy'];
const CHANGED_KNOWLEDGE: readonly KnowledgeId[] = ['know_insider_r1', 'know_confirmer_r1'];

const disclose = (ids: readonly KnowledgeId[]) => ids.map((knowledgeId) => ({ kind: 'disclose' as const, knowledgeId }));
const back = { id: 'c_dev_back', intent: 'small_talk' as const, textKey: 'dialogue.common.something_else', next: 'n_open' };
const leave = { id: 'c_dev_leave', intent: 'greeting' as const, textKey: 'dialogue.casual.c_leave', next: DIALOGUE_EXIT };

export const DEV_INVESTIGATION_DIALOGUE: DialogueGraph = {
  id: DEV_INVESTIGATION_DIALOGUE_ID,
  entryNodeId: 'n_open',
  nodes: [
    {
      id: 'n_open',
      lineKey: 'dev.inv.open',
      choices: [
        { id: 'c_dev_greet', intent: 'greeting', textKey: 'dev.inv.c_greet', next: 'n_hello' },
        { id: 'c_dev_ask', intent: 'small_talk', textKey: 'dev.inv.c_ask', next: 'n_ask' },
        { id: 'c_dev_bye', intent: 'greeting', textKey: 'dev.inv.c_bye', next: DIALOGUE_EXIT },
      ],
    },
    {
      id: 'n_ask',
      lineKey: 'dev.inv.ask',
      choices: [
        {
          id: 'c_dev_unusual',
          intent: 'investigation',
          textKey: 'dev.inv.c_unusual',
          effects: [...disclose(VISITOR_KNOWLEDGE), { kind: 'cover_signal', weight: 1 }],
          next: 'n_told',
          withheldNext: 'n_none',
        },
        {
          id: 'c_dev_plans',
          intent: 'sensitive_disclosure',
          textKey: 'dev.inv.c_plans',
          effects: [...disclose(PURPOSE_KNOWLEDGE), { kind: 'cover_signal', weight: 3 }],
          next: 'n_told',
          withheldNext: 'n_none',
        },
        // Always on offer (the menu never reveals a revision). Before a revision nobody holds this, so the answer is
        // "nothing"; afterwards the people who heard the visitors directly can say what changed (re-verification).
        {
          id: 'c_dev_changed',
          intent: 'investigation',
          textKey: 'dev.inv.c_changed',
          effects: [...disclose(CHANGED_KNOWLEDGE), { kind: 'cover_signal', weight: 1 }],
          next: 'n_told',
          withheldNext: 'n_none',
        },
        back,
      ],
    },
    { id: 'n_hello', lineKey: 'dev.inv.hello', choices: [back, leave] },
    { id: 'n_told', lineKey: 'dev.inv.told', choices: [back, leave] },
    { id: 'n_none', lineKey: 'dev.inv.none', choices: [back, leave] },
  ],
};

/**
 * The fixture's own text (English and Pidgin), kept here rather than in the shipped translation table so production
 * builds carry none of it. `installDevInvestigationText` merges it into the live tables, in DEV builds only.
 */
export const DEV_INVESTIGATION_TEXT: Readonly<Record<'en' | 'pcm', Readonly<Record<string, string>>>> = {
  en: {
    'dev.inv.open': '[dev fixture] "Yes? What is it?"',
    'dev.inv.c_greet': 'Just saying hello. (greeting)',
    'dev.inv.c_ask': 'Can I ask you something? (small talk)',
    'dev.inv.ask': '[dev fixture] "Go on."',
    'dev.inv.c_changed': 'Has anything changed since this morning? (investigation)',
    'dev.inv.c_unusual': 'Have you noticed anything unusual today? (investigation)',
    'dev.inv.c_plans': 'I am checking on the visitors who asked about closing time. What are they planning? (sensitive)',
    'dev.inv.c_bye': 'Never mind. (leave)',
    'dev.inv.hello': '[dev fixture] "Hello to you too."',
    'dev.inv.told': '[dev fixture] They tell you what they know. (Recorded as evidence: see the scenario panel.)',
    'dev.inv.none': '[dev fixture] "No, nothing I can tell you."',
  },
  pcm: {
    'dev.inv.open': '[dev fixture] "Yes? Wetin happen?"',
    'dev.inv.c_greet': 'I just dey greet. (greeting)',
    'dev.inv.c_ask': 'Make I ask you something? (small talk)',
    'dev.inv.ask': '[dev fixture] "Talk am."',
    'dev.inv.c_changed': 'Anything don change since morning? (investigation)',
    'dev.inv.c_unusual': 'You don notice anything wey no normal today? (investigation)',
    'dev.inv.c_plans': 'I dey check di visitors wey dey ask when voting go close. Wetin dem dey plan? (sensitive)',
    'dev.inv.c_bye': 'No worry. (leave)',
    'dev.inv.hello': '[dev fixture] "Good day to you too."',
    'dev.inv.told': '[dev fixture] E tell you wetin e know. (E don enter evidence: look di scenario panel.)',
    'dev.inv.none': '[dev fixture] "No, nothing wey I fit tell you."',
  },
};

export function installDevInvestigationText(tables: Record<'en' | 'pcm', object>): void {
  for (const lang of ['en', 'pcm'] as const) Object.assign(tables[lang] as Record<string, string>, DEV_INVESTIGATION_TEXT[lang]);
}
