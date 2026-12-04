import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { CrowdMoodState } from '../election/mood/crowdMoodTypes';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { TRANSLATIONS } from '../core/i18n/translations';
import { BASIC_DIALOGUE_ID, DIALOGUE_GRAPHS } from '../dialogue/dialogueContent';
import { DialogueEngine, type DialogueWorld } from '../dialogue/DialogueEngine';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { DialoguePanel } from './DialoguePanel';

class FakeWorld implements DialogueWorld {
  minutes = 600; // 10:00: still the "morning" greeting variant
  availability() { return 'available' as const; }
  personality() { return 'warm'; }
  role() { return 'voter'; }
  queueState() { return 'steady' as const; }
  mood(): CrowdMoodState { return 'calm'; }
  knows() { return false; }
  evidenceAtLeast() { return false; }
  objectiveStatus() { return undefined; }
  clockMinutes() { return this.minutes; }
  atSeconds() { return 100; }
  scenarioRevision() { return 0; }
}

describe('DialoguePanel', () => {
  let removeDocument: () => void;
  let parent: MockElement;

  beforeEach(() => {
    removeDocument = installMockDocument();
    (globalThis as unknown as { window: unknown }).window = new MockElement('window');
    parent = new MockElement('div');
  });

  afterEach(() => {
    removeDocument();
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('redraws the line when a contextual variant changes but the node and choices do not', () => {
    const world = new FakeWorld();
    const engine = new DialogueEngine({ graphs: DIALOGUE_GRAPHS, world });
    const i18n = new LocalizationService('en');
    const panel = new DialoguePanel({ parent: asHTMLElement(parent), i18n, engine });

    expect(engine.start('npc_a', BASIC_DIALOGUE_ID).ok).toBe(true);
    const line = () => parent.find('dialogue-line')!.textContent;
    const choiceIds = () => parent.find('dialogue-choices')!.children.map((b) => b.dataset.choice);

    expect(line()).toBe(TRANSLATIONS.en['dialogue.casual.greet.morning']);
    const beforeChoices = choiceIds();

    // The clock crosses midday while the conversation stays on the greeting node with the same four replies.
    world.minutes = 800;
    engine.update();

    expect(engine.view()!.nodeId).toBe('n_greet');
    expect(line()).toBe(TRANSLATIONS.en['dialogue.casual.greet.midday']);
    expect(choiceIds()).toEqual(beforeChoices);

    panel.dispose();
    engine.dispose();
  });

  it('does not re-render when neither the line nor the menu changed', () => {
    const world = new FakeWorld();
    const engine = new DialogueEngine({ graphs: DIALOGUE_GRAPHS, world });
    const i18n = new LocalizationService('en');
    const panel = new DialoguePanel({ parent: asHTMLElement(parent), i18n, engine });

    engine.start('npc_a', BASIC_DIALOGUE_ID);
    const lineEl = parent.find('dialogue-line')!;
    lineEl.textContent = 'sentinel';
    engine.update(); // nothing changed in the world

    expect(lineEl.textContent).toBe('sentinel');

    panel.dispose();
    engine.dispose();
  });
});
