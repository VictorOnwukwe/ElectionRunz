import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { ActStateMachine } from '../election/ActStateMachine';
import { AccreditationService } from '../election/accreditation/AccreditationService';
import { OfficialService } from '../election/officials/OfficialService';
import { QueueSystem } from '../election/queue/QueueSystem';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../world/markers';
import { AccreditationDebugPanel } from './AccreditationDebugPanel';
import { AccreditationPanel } from './AccreditationPanel';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => uninstall());

function rig() {
  const machine = new ActStateMachine({ strict: true });
  machine.transitionToPhase('arrival');
  machine.transitionToPhase('tutorial');
  machine.transitionToPhase('queue');
  const queue = new QueueSystem({
    slots: getQueueSlotPoses(),
    departureRoute: getQueueDepartureRoute(),
    settings: {
      civilianCount: 0,
      releaseIntervalSeconds: 5,
      civilianSpeed: 1.6,
      arriveRadius: 1,
      driftDistance: 8,
      driftGraceSeconds: 5,
    },
  });
  const officials = new OfficialService(queue, machine);
  const accreditation = new AccreditationService(officials, { verifySeconds: 2, successHoldSeconds: 1 });
  queue.joinPlayer();
  const front = queue.slotPose(0);
  queue.update(0.1, front.x, front.z);
  const parent = new MockElement('div');
  const i18n = new LocalizationService('en');
  const panel = new AccreditationPanel({ parent: asHTMLElement(parent), i18n, accreditation });
  const tick = (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / 0.05); i++) {
      accreditation.update(0.05);
      panel.update();
    }
  };
  return { machine, queue, officials, accreditation, parent, i18n, panel, tick };
}

describe('AccreditationPanel', () => {
  it('is hidden until accreditation starts', () => {
    const { parent } = rig();
    expect(parent.find('accreditation-overlay')!.style.display).toBe('none');
  });

  it('shows the card with localized text, checklist and a moving progress bar while verifying', () => {
    const { parent, accreditation, tick } = rig();
    accreditation.begin();
    const overlay = parent.find('accreditation-overlay')!;
    expect(overlay.style.display).toBe('flex');
    expect(overlay.getAttribute('data-status')).toBe('in_progress');
    expect(parent.find('accreditation-title')!.textContent).toBe('Accreditation');
    expect(parent.find('accreditation-intro')!.textContent).toContain('verified first');
    expect(parent.find('accreditation-step')!.textContent).toBe('Finding you on the register');

    const bar = parent.find('accreditation-bar')!;
    expect(bar.getAttribute('role')).toBe('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('0');

    tick(1);
    expect(bar.getAttribute('aria-valuenow')).toBe('50');
    expect(parent.find('accreditation-bar-fill')!.style.width).toBe('50%');
    expect(parent.find('accreditation-result')!.style.display).toBe('none');
    expect(parent.find('accreditation-retry')!.style.display).toBe('none');
  });

  it('lights the checklist steps as the run progresses', () => {
    const { parent, accreditation, tick } = rig();
    accreditation.begin();
    const steps = parent.find('accreditation-steps')!.children;
    expect(steps.map((s) => s.getAttribute('data-state'))).toEqual(['active', 'todo', 'todo']);
    tick(1);
    expect(steps.map((s) => s.getAttribute('data-state'))).toEqual(['done', 'active', 'todo']);
    tick(1.1);
    expect(steps.map((s) => s.getAttribute('data-state'))).toEqual(['done', 'done', 'done']);
  });

  it('shows the success message through the hold, then closes', () => {
    const { parent, tick, accreditation } = rig();
    accreditation.begin();
    tick(2.05);
    const overlay = parent.find('accreditation-overlay')!;
    expect(overlay.getAttribute('data-status')).toBe('success');
    expect(overlay.style.display).toBe('flex');
    expect(parent.find('accreditation-result')!.textContent).toBe('Verified. You can now collect your ballot paper.');
    expect(parent.find('accreditation-bar-fill')!.style.width).toBe('100%');
    tick(1);
    expect(overlay.style.display).toBe('none');
  });

  it('shows a failure with Try again and Close, and the buttons drive the service', () => {
    const { parent, accreditation } = rig();
    accreditation.begin();
    accreditation.debugForceFailure();
    const retry = parent.find('accreditation-retry')!;
    const close = parent.find('accreditation-close')!;
    expect(parent.find('accreditation-overlay')!.getAttribute('data-status')).toBe('failed');
    expect(parent.find('accreditation-result')!.textContent).toBe('Verification did not complete. Please try again.');
    expect(retry.style.display).toBe('block');
    expect(retry.textContent).toBe('Try again');
    expect(close.textContent).toBe('Close');

    retry.dispatchEvent({ type: 'click' });
    expect(accreditation.status).toBe('in_progress');
    expect(retry.style.display).toBe('none');

    accreditation.debugForceFailure();
    close.dispatchEvent({ type: 'click' });
    expect(accreditation.status).toBe('not_started');
    expect(parent.find('accreditation-overlay')!.style.display).toBe('none');
  });

  it('never shows a stale card after a reset', () => {
    const { parent, accreditation, officials, tick } = rig();
    accreditation.begin();
    tick(1);
    officials.reset();
    expect(parent.find('accreditation-overlay')!.style.display).toBe('none');
    expect(parent.find('accreditation-overlay')!.getAttribute('data-status')).toBe('not_started');
    // The player is still at the front, so a fresh run is allowed and shows a fresh card from 0%.
    accreditation.begin();
    expect(parent.find('accreditation-overlay')!.style.display).toBe('flex');
    expect(parent.find('accreditation-bar')!.getAttribute('aria-valuenow')).toBe('0');
  });

  it('re-renders in Pidgin when the language changes mid-run', () => {
    const { parent, accreditation, i18n } = rig();
    accreditation.begin();
    i18n.setLanguage('pcm');
    expect(parent.find('accreditation-step')!.textContent).toBe('We dey find you for di register');
    expect(parent.find('accreditation-intro')!.textContent).toContain('Dem go verify you first');
  });

  it('makes touch-sized buttons available and cleans up on dispose', () => {
    const { parent, panel } = rig();
    expect(parent.find('accreditation-retry')!.tagName).toBe('BUTTON');
    expect(parent.find('accreditation-retry')!.type).toBe('button');
    panel.dispose();
    expect(parent.find('accreditation-overlay')).toBeNull();
  });
});

describe('AccreditationDebugPanel', () => {
  it('shows the state and its buttons call the debug controls', () => {
    const { parent, accreditation, machine } = rig();
    const dbg = new AccreditationDebugPanel({
      parent: asHTMLElement(parent),
      accreditation,
      canRewind: () => machine.phase === 'queue' || machine.phase === 'accreditation',
    });
    expect(parent.find('accreditation-debug-label')!.textContent).toBe('Accreditation: not_started');

    parent.find('accreditation-debug-fail')!.dispatchEvent({ type: 'click' });
    expect(parent.find('accreditation-debug-label')!.textContent).toBe('Accreditation: not_started (fail armed)');

    parent.find('accreditation-debug-success')!.dispatchEvent({ type: 'click' });
    expect(accreditation.status).toBe('success');
    expect(parent.find('accreditation-debug-label')!.textContent).toBe('Accreditation: success');

    parent.find('accreditation-debug-reset')!.dispatchEvent({ type: 'click' });
    expect(accreditation.status).toBe('not_started');
    dbg.dispose();
    expect(parent.find('accreditation-debug')).toBeNull();
  });
});
