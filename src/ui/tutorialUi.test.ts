import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalizationService } from '../core/i18n/LocalizationService';
import { ActStateMachine } from '../election/ActStateMachine';
import { TutorialProgression } from '../election/tutorial/TutorialProgression';
import type { TutorialSignals } from '../election/tutorial/tutorialSteps';
import { InteractionSystem } from '../interaction/InteractionSystem';
import { asHTMLElement, installMockDocument, MockElement } from '../testing/mockDom';
import { InteractionPrompt } from './InteractionPrompt';
import { TouchStickVisual } from './TouchStickVisual';
import { TutorialDebugPanel } from './TutorialDebugPanel';
import { TutorialPrompt } from './TutorialPrompt';

let uninstall: () => void;
beforeEach(() => {
  uninstall = installMockDocument();
});
afterEach(() => {
  uninstall();
  vi.useRealTimers();
});

function makeTutorial() {
  const machine = new ActStateMachine({ strict: true });
  const signals: TutorialSignals = { travelled: 0, looked: 0, inArrivalZone: false, queued: false };
  const tutorial = new TutorialProgression({
    machine,
    signals: () => signals,
    thresholds: { moveDistance: 4, lookRadians: 0.7, hintDelaySeconds: 10 },
    onSkipJoinQueue: () => {
      signals.queued = true;
    },
  });
  return { machine, signals, tutorial };
}

describe('TutorialPrompt', () => {
  it('is hidden until the tutorial starts, then shows step, counter and localized prompt', () => {
    const parent = new MockElement('div');
    const i18n = new LocalizationService('en');
    const { machine, tutorial } = makeTutorial();
    new TutorialPrompt({ parent: asHTMLElement(parent), i18n, tutorial });

    const card = parent.find('tutorial-card')!;
    expect(card.style.display).toBe('none');

    machine.advancePhase();
    expect(card.style.display).toBe('flex');
    expect(card.getAttribute('data-step')).toBe('movement');
    expect(parent.find('tutorial-progress')!.textContent).toBe('Step 1 of 5');
    expect(parent.find('tutorial-prompt')!.textContent).toBe('Walk a few steps toward the polling unit.');
    expect(parent.find('tutorial-hint')!.style.display).toBe('none');
  });

  it('never shows a stale step after skips: it always reflects the tutorial', () => {
    const parent = new MockElement('div');
    const { machine, tutorial } = makeTutorial();
    new TutorialPrompt({ parent: asHTMLElement(parent), i18n: new LocalizationService('en'), tutorial });
    machine.advancePhase();
    tutorial.skipCurrentStep();
    tutorial.skipCurrentStep();
    const card = parent.find('tutorial-card')!;
    expect(card.getAttribute('data-step')).toBe('approach');
    expect(parent.find('tutorial-progress')!.textContent).toBe('Step 3 of 5');
  });

  it('hides when the tutorial completes and after a reset', () => {
    const parent = new MockElement('div');
    const { machine, tutorial } = makeTutorial();
    new TutorialPrompt({ parent: asHTMLElement(parent), i18n: new LocalizationService('en'), tutorial });
    machine.advancePhase();
    for (let i = 0; i < 5; i++) tutorial.skipCurrentStep();
    const card = parent.find('tutorial-card')!;
    expect(card.style.display).toBe('none');

    tutorial.restart();
    expect(card.style.display).toBe('flex');
    machine.reset();
    expect(card.style.display).toBe('none');
  });

  it('shows the hint after the delay, hides it on the next step, and covers touch and keyboard', () => {
    const parent = new MockElement('div');
    const { machine, tutorial } = makeTutorial();
    new TutorialPrompt({ parent: asHTMLElement(parent), i18n: new LocalizationService('en'), tutorial });
    machine.advancePhase();
    tutorial.update(11);
    const hint = parent.find('tutorial-hint')!;
    expect(hint.style.display).toBe('block');
    // Not keyboard-only copy: both input families are named.
    expect(hint.textContent).toMatch(/Touch/);
    expect(hint.textContent).toMatch(/Keyboard/);
    tutorial.skipCurrentStep();
    expect(hint.style.display).toBe('none');
  });

  it('re-renders when the language changes, and every step has Pidgin copy', () => {
    const parent = new MockElement('div');
    const i18n = new LocalizationService('en');
    const { machine, tutorial } = makeTutorial();
    new TutorialPrompt({ parent: asHTMLElement(parent), i18n, tutorial });
    machine.advancePhase();
    const prompt = parent.find('tutorial-prompt')!;
    const english = prompt.textContent;
    i18n.setLanguage('pcm');
    expect(prompt.textContent).not.toBe(english);
    expect(prompt.textContent).toBe('Waka small go meet di polling unit.');
    expect(parent.find('tutorial-progress')!.textContent).toBe('Step 1 for 5');
  });

  it('dispose removes the card and its listeners', () => {
    const parent = new MockElement('div');
    const i18n = new LocalizationService('en');
    const { tutorial } = makeTutorial();
    const prompt = new TutorialPrompt({ parent: asHTMLElement(parent), i18n, tutorial });
    expect(tutorial.events.listenerCount('changed')).toBe(1);
    expect(i18n.events.listenerCount('languageChanged')).toBe(1);
    prompt.dispose();
    expect(parent.children).toHaveLength(0);
    expect(tutorial.events.listenerCount('changed')).toBe(0);
    expect(i18n.events.listenerCount('languageChanged')).toBe(0);
  });
});

describe('InteractionPrompt', () => {
  function make() {
    const parent = new MockElement('div');
    const i18n = new LocalizationService('en');
    const interactions = new InteractionSystem();
    const onActivate = vi.fn();
    const prompt = new InteractionPrompt({ parent: asHTMLElement(parent), i18n, interactions, onActivate });
    interactions.register({ id: 'info_board', x: 0, z: 0, radius: 2, labelKey: 'interaction.infoBoard' });
    return { parent, i18n, interactions, onActivate, prompt };
  }

  it('shows a labelled button only while a point is in range, and tapping it activates', () => {
    const { parent, interactions, onActivate } = make();
    const button = parent.find('interaction-prompt')!;
    expect(button.style.display).toBe('none');

    interactions.update(0, 0, false);
    expect(button.style.display).toBe('block');
    expect(button.textContent).toBe('Check notice board');
    expect(button.getAttribute('data-point')).toBe('info_board');

    button.dispatchEvent({ type: 'click' });
    expect(onActivate).toHaveBeenCalledTimes(1);

    interactions.update(50, 50, false);
    expect(button.style.display).toBe('none');
  });

  it('relabels on language change', () => {
    const { parent, i18n, interactions } = make();
    interactions.update(0, 0, false);
    i18n.setLanguage('pcm');
    expect(parent.find('interaction-prompt')!.textContent).toBe('Check di notice board');
    // A closer point takes over the prompt.
    interactions.register({ id: 'queue_join', x: 0.5, z: 0, radius: 1, labelKey: 'interaction.joinQueue' });
    interactions.update(0.5, 0, false);
    expect(parent.find('interaction-prompt')!.textContent).toBe('Join di line');
  });

  it('messages auto-hide, replace each other, and clear on dispose without leaking timers', () => {
    vi.useFakeTimers();
    const { parent, prompt } = make();
    const msg = parent.find('hud-message')!;
    prompt.showMessage('one', 1000);
    expect(msg.style.display).toBe('block');
    expect(msg.textContent).toBe('one');
    prompt.showMessage('two', 5000);
    vi.advanceTimersByTime(2000);
    expect(msg.textContent).toBe('two'); // the first timer did not hide the second message
    vi.advanceTimersByTime(3500);
    expect(msg.style.display).toBe('none');

    prompt.showMessage('three', 5000);
    prompt.dispose();
    expect(vi.getTimerCount()).toBe(0);
    expect(parent.children).toHaveLength(0);
  });

  it('removes its listeners on dispose', () => {
    const { prompt, interactions, i18n } = make();
    prompt.dispose();
    expect(interactions.events.listenerCount('focusChanged')).toBe(0);
    expect(i18n.events.listenerCount('languageChanged')).toBe(0);
  });
});

describe('TutorialDebugPanel', () => {
  it('shows the current step and wires skip and reset', () => {
    const parent = new MockElement('div');
    const { machine, tutorial } = makeTutorial();
    new TutorialDebugPanel({ parent: asHTMLElement(parent), tutorial });
    const label = parent.find('tutorial-debug-label')!;
    expect(label.textContent).toBe('Tutorial: not started');

    machine.advancePhase();
    expect(label.textContent).toBe('Tutorial 1/5: movement');

    parent.find('tutorial-debug-skip')!.dispatchEvent({ type: 'click' });
    expect(label.textContent).toBe('Tutorial 2/5: look');

    parent.find('tutorial-debug-reset')!.dispatchEvent({ type: 'click' });
    expect(label.textContent).toBe('Tutorial 1/5: movement');

    for (let i = 0; i < 5; i++) parent.find('tutorial-debug-skip')!.dispatchEvent({ type: 'click' });
    expect(label.textContent).toBe('Tutorial: complete');
    // Skip with nothing active is harmless.
    parent.find('tutorial-debug-skip')!.dispatchEvent({ type: 'click' });
    expect(label.textContent).toBe('Tutorial: complete');
  });
});

describe('TouchStickVisual', () => {
  it('shows at the touch point, follows the thumb, and hides', () => {
    const parent = new MockElement('div');
    const visual = new TouchStickVisual(asHTMLElement(parent));
    const base = parent.find('touch-stick-base')!;
    const knob = parent.find('touch-stick-knob')!;
    expect(base.style.display).toBe('none');
    visual.show(120, 340);
    expect(base.style.display).toBe('block');
    expect(base.style.left).toBe('120px');
    expect(base.style.top).toBe('340px');
    visual.move(10, -20);
    expect(knob.style.transform).toContain('10px');
    visual.hide();
    expect(base.style.display).toBe('none');
    visual.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
