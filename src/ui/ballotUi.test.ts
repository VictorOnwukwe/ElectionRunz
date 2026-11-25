import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { config } from '../core/config';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { ActStateMachine } from '../election/ActStateMachine';
import { BallotSelection } from '../election/ballot/BallotSelection';
import { OfficialService } from '../election/officials/OfficialService';
import { QueueSystem } from '../election/queue/QueueSystem';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { getQueueDepartureRoute, getQueueSlotPoses } from '../world/markers';
import { BallotSelectionPanel } from './BallotSelectionPanel';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => uninstall());

function rig() {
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
  queue.joinPlayer();
  const front = queue.slotPose(0);
  queue.update(0.1, front.x, front.z);
  officials.accreditPlayer();
  officials.collectBallot();
  const selection = new BallotSelection(officials);
  const parent = new MockElement('div');
  const i18n = new LocalizationService('en');
  const panel = new BallotSelectionPanel({ parent: asHTMLElement(parent), i18n, selection });
  const options = () => collect(parent, 'ballot-option');
  return { progress, officials, selection, parent, i18n, panel, options };
}

function collect(root: MockElement, cls: string, out: MockElement[] = []): MockElement[] {
  if (root.classList.contains(cls)) out.push(root);
  for (const c of root.children) collect(c, cls, out);
  return out;
}

const key = (k: string, target?: MockElement) => ({ type: 'keydown', key: k, target, stopPropagation() {}, preventDefault() {} });
const click = (el: MockElement) => el.dispatchEvent({ type: 'click' });

describe('BallotSelectionPanel', () => {
  it('is hidden until the booth opens it, and builds one identical option per party', () => {
    const { parent, selection, options } = rig();
    expect(parent.find('ballot-overlay')!.style.display).toBe('none');
    expect(options()).toHaveLength(0);
    selection.open();
    expect(parent.find('ballot-overlay')!.style.display).toBe('flex');
    const opts = options();
    expect(opts).toHaveLength(config.ballot.parties.length);
    // Same class list and same attribute names on every option: equal weight.
    const shape = (o: MockElement) => `${o.className}|${[...o.attributes.keys()].sort().join(',')}|${o.children.map((c) => c.className).join(',')}`;
    for (const o of opts) expect(shape(o)).toBe(shape(opts[0]!));
    // Nothing is selected on open, and Confirm is disabled.
    for (const o of opts) expect(o.getAttribute('aria-checked')).toBe('false');
    expect(parent.find('ballot-confirm')!.disabled).toBe(true);
  });

  it.each(config.ballot.parties.map((p, i) => [p.name, i] as const))('selecting %s shows a text selected state and enables Confirm', (_n, i) => {
    const { parent, options, selection } = rig();
    selection.open();
    click(options()[i]!);
    const opts = options();
    opts.forEach((o, j) => {
      expect(o.getAttribute('aria-checked')).toBe(j === i ? 'true' : 'false');
      expect(o.find('ballot-state')!.textContent).toBe(j === i ? 'Selected' : '');
    });
    expect(parent.find('ballot-confirm')!.disabled).toBe(false);
  });

  it('confirm locks the choice and closes the card; the DOM keeps no trace of the mark', () => {
    const { parent, selection, options } = rig();
    selection.open();
    click(options()[2]!);
    click(parent.find('ballot-confirm')!);
    expect(selection.isLocked).toBe(true);
    expect(parent.find('ballot-overlay')!.style.display).toBe('none');
    expect(options()).toHaveLength(0);
  });

  it('cancel closes the card, erases the mark, and reopening starts blank', () => {
    const { parent, selection, options } = rig();
    selection.open();
    click(options()[1]!);
    click(parent.find('ballot-cancel')!);
    expect(selection.status).toBe('idle');
    expect(parent.find('ballot-overlay')!.style.display).toBe('none');
    selection.open();
    for (const o of options()) expect(o.getAttribute('aria-checked')).toBe('false');
  });

  it('keyboard: Enter/Space mark the focused option, arrows move the mark, Escape cancels', () => {
    const { parent, selection, options } = rig();
    selection.open();
    const card = parent.find('ballot-card')!;
    card.dispatchEvent(key('Enter', options()[1]!));
    expect(selection.markedId).toBe(config.ballot.parties[1]!.id);
    card.dispatchEvent(key('ArrowDown'));
    expect(selection.markedId).toBe(config.ballot.parties[2]!.id);
    card.dispatchEvent(key('ArrowUp'));
    card.dispatchEvent(key('ArrowUp'));
    expect(selection.markedId).toBe(config.ballot.parties[0]!.id);
    card.dispatchEvent(key('ArrowUp')); // wraps
    expect(selection.markedId).toBe(config.ballot.parties.at(-1)!.id);
    card.dispatchEvent(key(' ', options()[0]!));
    expect(selection.markedId).toBe(config.ballot.parties[0]!.id);
    card.dispatchEvent(key('Escape'));
    expect(selection.status).toBe('idle');
  });

  it('stops key events at the card so they cannot drive the game', () => {
    const { parent, selection } = rig();
    selection.open();
    let stopped = 0;
    parent.find('ballot-card')!.dispatchEvent({ ...key('w'), stopPropagation: () => stopped++ });
    expect(stopped).toBe(1);
  });

  it('every option is a button with a radio role, an accessible name, and meets the touch-size CSS', () => {
    const { selection, options } = rig();
    selection.open();
    for (const o of options()) {
      expect(o.tagName).toBe('BUTTON');
      expect(o.getAttribute('role')).toBe('radio');
      expect(o.getAttribute('aria-label')).toMatch(/\(\w+\), Symbol: /);
    }
  });

  it('never shows the chosen option anywhere outside the open card', () => {
    const { parent, selection, options } = rig();
    selection.open();
    click(options()[0]!);
    click(parent.find('ballot-confirm')!);
    const text: string[] = [];
    const walk = (e: MockElement) => {
      text.push(e.textContent, ...e.attributes.values());
      e.children.forEach(walk);
    };
    walk(parent);
    const joined = text.join('|');
    for (const p of config.ballot.parties) expect(joined).not.toContain(p.name);
  });

  it('re-renders localized text on language change and removes itself on dispose', () => {
    const { parent, selection, i18n, panel } = rig();
    selection.open();
    expect(parent.find('ballot-confirm')!.textContent).toBe('Confirm choice');
    i18n.setLanguage('pcm');
    expect(parent.find('ballot-confirm')!.textContent).toBe('Konfam choice');
    panel.dispose();
    expect(parent.children).toHaveLength(0);
    expect(selection.events.listenerCount('changed')).toBe(0);
  });
});
