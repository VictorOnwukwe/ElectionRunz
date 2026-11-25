import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { TRANSLATIONS } from '../core/i18n/translations';
import { ActStateMachine } from '../election/ActStateMachine';
import { Act1Completion } from '../election/completion/Act1Completion';
import { OfficialService } from '../election/officials/OfficialService';
import { QueueSystem } from '../election/queue/QueueSystem';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../world/markers';
import { Act1CompletionPanel } from './Act1CompletionPanel';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => uninstall());

function rig(lang: 'en' | 'pcm' = 'en') {
  const progress = new ActStateMachine({ strict: true });
  progress.transitionToPhase('arrival');
  progress.transitionToPhase('tutorial');
  progress.transitionToPhase('queue');
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: { civilianCount: 0, releaseIntervalSeconds: 5, civilianSpeed: 1.6, arriveRadius: 1, driftDistance: 8, driftGraceSeconds: 5 },
  });
  const officials = new OfficialService(queue, progress);
  const completion = new Act1Completion(officials, progress, { confirmationSeconds: 1, messageSeconds: 5 });
  const parent = new MockElement('div');
  const i18n = new LocalizationService(lang);
  const panel = new Act1CompletionPanel({ parent: asHTMLElement(parent), i18n, completion });
  queue.joinPlayer();
  const f = queue.slotPose(0);
  queue.update(0.1, f.x, f.z);
  const finish = () => {
    officials.accreditPlayer();
    officials.collectBallot();
    // The booth step is covered elsewhere; here the player already marked a ballot.
    (officials as unknown as { hasPlayerSelectedVote: boolean }).hasPlayerSelectedVote = true;
    progress.transitionToPhase('voting');
    officials.depositBallot();
    for (let i = 0; i < 25; i++) completion.update(0.05);
  };
  return { progress, completion, parent, i18n, panel, finish };
}

describe('Act1CompletionPanel', () => {
  it('is hidden until Act 1 completes, then shows the English copy', () => {
    const { parent, finish } = rig();
    const root = parent.find('act-complete')!;
    expect(root.style.display).toBe('none');
    finish();
    expect(root.style.display).toBe('flex');
    expect(parent.find('act-complete-line-main')!.textContent).toBe('Your vote is cast. Election Day continues.');
    expect(parent.find('act-complete-line')!.textContent.length).toBeGreaterThan(0);
  });

  it('shows the Pidgin copy, and switches live', () => {
    const { parent, finish, i18n } = rig('pcm');
    finish();
    expect(parent.find('act-complete-line-main')!.textContent).toBe('Your vote don enter. Election Day still dey go.');
    i18n.setLanguage('en');
    expect(parent.find('act-complete-line-main')!.textContent).toBe('Your vote is cast. Election Day continues.');
  });

  it('OK dismisses it cleanly and leaves Act 1 complete', () => {
    const { parent, completion, finish, progress } = rig();
    finish();
    parent.find('act-complete-ok')!.dispatchEvent({ type: 'click' });
    expect(parent.find('act-complete')!.style.display).toBe('none');
    expect(completion.isComplete).toBe(true);
    expect(progress.phase).toBe('complete');
  });

  it('hides on reset and removes itself on dispose', () => {
    const { parent, completion, finish, panel } = rig();
    finish();
    completion.reset();
    expect(parent.find('act-complete')!.style.display).toBe('none');
    panel.dispose();
    expect(parent.children).toHaveLength(0);
    expect(completion.events.listenerCount('changed')).toBe(0);
  });
});

describe('end-of-Act-1 copy boundaries', () => {
  const FORBIDDEN = /security|police|soldier|confront|fight|thug|interfer|must |have to|need to|meaningless|pointless|useless|until the|don't leave|do not leave|remain until/i;
  for (const [lang, table] of Object.entries(TRANSLATIONS)) {
    it(`${lang}: completion copy implies no confrontation, obligation, or that voting needs follow-up`, () => {
      const entries = Object.entries(table).filter(([k]) => k.startsWith('act1.complete.'));
      expect(entries.length).toBe(4);
      for (const [, text] of entries) expect(text).not.toMatch(FORBIDDEN);
    });
  }
});
