import type { AssistanceDef } from './assistanceRequests';

/**
 * TEST-ONLY stand-in helpers for exercising `VoterAssistance` once-per-run rules and the help card. The game ships
 * no fixed helpers (help comes from procedural scenarios on roster voters), so nothing outside tests imports this.
 * Copy is borrowed from existing scenario keys so no player-facing text exists only for tests.
 */
export const TEST_FIXED_REQUESTS: readonly AssistanceDef[] = [
  {
    id: 'test_signage',
    category: 'PROCEDURAL_GUIDANCE',
    civicDelta: 1,
    x: -1.8,
    z: 9.2,
    radius: 2.2,
    speakerKey: 'scenario.queue_signage_confusion.speaker',
    askKey: 'scenario.queue_signage_confusion.ask',
    helpKey: 'scenario.queue_signage_confusion.help',
    resultKey: 'scenario.queue_signage_confusion.result',
  },
  {
    id: 'test_wrong_unit',
    category: 'PROCEDURAL_GUIDANCE',
    civicDelta: 1,
    x: 5.9,
    z: 6.4,
    radius: 2.2,
    speakerKey: 'scenario.wrong_polling_unit.speaker',
    askKey: 'scenario.wrong_polling_unit.ask',
    helpKey: 'scenario.wrong_polling_unit.help',
    resultKey: 'scenario.wrong_polling_unit.result',
  },
  {
    id: 'test_priority',
    category: 'ACCESSIBILITY',
    civicDelta: 1,
    x: -0.4,
    z: 4.6,
    radius: 2.2,
    speakerKey: 'scenario.priority_assistance.speaker',
    askKey: 'scenario.priority_assistance.ask',
    helpKey: 'scenario.priority_assistance.help',
    resultKey: 'scenario.priority_assistance.result',
  },
];
