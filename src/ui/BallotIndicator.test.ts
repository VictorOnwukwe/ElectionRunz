import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { OfficialService } from '../election/officials/OfficialService';
import { ActStateMachine } from '../election/ActStateMachine';
import { QueueSystem } from '../election/queue/QueueSystem';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../world/markers';
import { BallotIndicator } from './BallotIndicator';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => uninstall());

function rig(): {
  parent: MockElement;
  i18n: LocalizationService;
  officials: OfficialService;
  indicator: BallotIndicator;
} {
  const parent = new MockElement('div');
  const i18n = new LocalizationService('en');
  const progress = new ActStateMachine({ strict: true });
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: {
      civilianCount: 0,
      releaseIntervalSeconds: 5,
      civilianSpeed: 1.6,
      arriveRadius: 1.0,
      driftDistance: 8,
      driftGraceSeconds: 5,
    },
  });
  const officials = new OfficialService(queue, progress);

  progress.transitionToPhase('arrival');
  progress.transitionToPhase('tutorial');
  progress.transitionToPhase('queue');

  queue.joinPlayer();
  const front = queue.slotPose(0);
  queue.update(0.1, front.x, front.z);

  const indicator = new BallotIndicator({
    parent: asHTMLElement(parent),
    i18n,
    officials,
  });

  return { parent, i18n, officials, indicator };
}

describe('BallotIndicator HUD component', () => {
  it('is hidden by default when player does not hold a ballot', () => {
    const { indicator, parent } = rig();

    expect(indicator.isVisible).toBe(false);
    const el = parent.find('hud-ballot-indicator');
    expect(el).not.toBeNull();
    expect(el?.style.display).toBe('none');

    indicator.dispose();
  });

  it('becomes visible with serial number when ballot is collected', () => {
    const { indicator, officials, parent } = rig();

    officials.accreditPlayer();
    officials.collectBallot();

    expect(indicator.isVisible).toBe(true);
    const label = parent.find('hud-ballot-label');
    expect(label?.textContent).toContain('Official Ballot in hand');
    expect(label?.textContent).toContain('PU01-2026-');

    indicator.dispose();
  });

  it('updates text dynamically when language changes', () => {
    const { indicator, officials, i18n, parent } = rig();

    officials.accreditPlayer();
    officials.collectBallot();

    const label = parent.find('hud-ballot-label');
    expect(label?.textContent).toContain('Official Ballot in hand');

    i18n.setLanguage('pcm');
    expect(label?.textContent).toContain('Official Ballot dey your hand');

    indicator.dispose();
  });

  it('hides when vote is cast or official state is reset', () => {
    const { indicator, officials } = rig();

    officials.accreditPlayer();
    officials.collectBallot();
    expect(indicator.isVisible).toBe(true);

    officials.recordVoteCast();
    expect(indicator.isVisible).toBe(false);

    // Re-test reset
    officials.reset();
    expect(indicator.isVisible).toBe(false);

    indicator.dispose();
  });

  it('disposes cleanly and removes elements from DOM', () => {
    const { indicator, parent } = rig();

    expect(parent.find('hud-ballot-indicator')).not.toBeNull();
    indicator.dispose();
    expect(parent.find('hud-ballot-indicator')).toBeNull();
  });
});
